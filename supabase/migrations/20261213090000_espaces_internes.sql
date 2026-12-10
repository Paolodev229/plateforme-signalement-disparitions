-- =============================================================================
-- Étape 8 : espaces internes (modération, commissariat) et tâche des fichiers.
--
-- 1. traiter_signalements_avis : la modération décide une fois pour tous les
--    signalements en attente d'un même avis (garder, retirer, transmettre à l'INF),
--    avec bannissement du déclarant si besoin.
-- 2. telephone_declarant : le commissariat sollicité (ou la modération) obtient le
--    numéro du déclarant pour contrôler la plainte. Chaque consultation est journalisée.
-- 3. Tâche des fichiers : toutes les 10 minutes, pg_cron appelle la fonction
--    « taches-fichiers » (Supabase Edge Function), qui exécute la file
--    « taches_fichiers » avec la clé de service. L'adresse de la fonction et le
--    secret partagé sont lus dans Vault (« taches_fichiers_url », « taches_fichiers_secret »),
--    à créer une fois par projet (voir le README). Sans eux, l'appel est simplement sauté.
-- =============================================================================

alter type public.action_journal add value if not exists 'telephone_declarant_consulte';

-- 1. Décision sur tous les signalements en attente d'un avis -------------------
create function public.traiter_signalements_avis(
  p_avis uuid,
  p_decision public.statut_signalement,
  p_bannir_declarant boolean default false,
  p_motif text default null
) returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  v_signalement uuid;
  v_nombre int := 0;
begin
  if not prive.est_equipe() then
    raise exception 'Action réservée à la modération.' using errcode = '42501';
  end if;
  if p_decision = 'avis_retire' and nullif(btrim(p_motif), '') is null then
    raise exception 'Indiquez le motif du retrait.' using errcode = '22023';
  end if;
  for v_signalement in
    select id from public.signalements where avis_id = p_avis and statut = 'nouveau' order by created_at
  loop
    -- Le bannissement n'est fait qu'une fois, avec le premier signalement.
    perform public.traiter_signalement(v_signalement, p_decision, p_bannir_declarant and v_nombre = 0, p_motif);
    v_nombre := v_nombre + 1;
  end loop;
  if v_nombre = 0 then
    raise exception 'Aucun signalement en attente pour cet avis.' using errcode = 'P0002';
  end if;
  return v_nombre;
end;
$$;
revoke all on function public.traiter_signalements_avis(uuid, public.statut_signalement, boolean, text) from public, anon;
grant execute on function public.traiter_signalements_avis(uuid, public.statut_signalement, boolean, text) to authenticated;

-- 2. Numéro du déclarant, pour le contrôle par la police ----------------------
create function public.telephone_declarant(p_avis uuid) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_telephone text;
begin
  if not (
    prive.est_equipe()
    or exists (select 1 from public.avis
                where id = p_avis and confiance = 'verification_demandee'
                  and commissariat_id = prive.mon_commissariat())
  ) then
    raise exception 'Action non autorisée.' using errcode = '42501';
  end if;
  select p.telephone into v_telephone
    from public.avis_prive ap join public.profiles p on p.id = ap.declarant_id
   where ap.avis_id = p_avis;
  if v_telephone is null then
    raise exception 'Déclarant introuvable.' using errcode = 'P0002';
  end if;
  perform prive.journaliser(p_avis, 'telephone_declarant_consulte');
  return v_telephone;
end;
$$;
revoke all on function public.telephone_declarant(uuid) from public, anon;
grant execute on function public.telephone_declarant(uuid) to authenticated;

-- 3. Tâche planifiée des fichiers ----------------------------------------------
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- Appelle la fonction « taches-fichiers » s'il y a du travail et si Vault est configuré.
create function prive.lancer_taches_fichiers() returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'taches_fichiers_url');
  v_secret text := (select decrypted_secret from vault.decrypted_secrets where name = 'taches_fichiers_secret');
begin
  if v_url is null or v_secret is null then
    return;
  end if;
  if not exists (select 1 from public.taches_fichiers
                  where fait_le is null and annule_le is null and a_faire_le <= now() and tentatives < 5) then
    return;
  end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('content-type', 'application/json', 'x-tache-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
end;
$$;
revoke all on function prive.lancer_taches_fichiers() from public, anon, authenticated;

select cron.schedule('taches-fichiers', '*/10 * * * *', 'select prive.lancer_taches_fichiers()');

-- Droits minimaux de la fonction « taches-fichiers » (clé de service) : lire la file
-- et les chemins des fichiers, noter le résultat. Rien d'autre.
grant select on public.taches_fichiers to service_role;
grant update (fait_le, tentatives, erreur) on public.taches_fichiers to service_role;
grant select (id, photo_path, photo_reduites, description_audio_path) on public.avis to service_role;
grant update (photo_archivee) on public.avis to service_role;
