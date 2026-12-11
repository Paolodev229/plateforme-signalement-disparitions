-- =============================================================================
-- Durcissement après l'audit du 11 décembre 2026 (audits/audit-2026-12-11.md)
-- E1 : plus de modification directe d'un avis (chemins de fichiers compris).
-- M2 : l'équipe ne lit plus directement le téléphone et l'e-mail des profils.
-- M3 : un fichier déjà utilisé par un avis ne se remplace ni ne se supprime ;
--      un compte banni ne touche plus à ses fichiers.
-- M6 : limite de fichiers envoyés par jour ; liste des fichiers orphelins pour la purge.
-- E2 : adresses e-mail jetables refusées à l'inscription (crochet Auth).
-- F3 : le journal n'est lisible que par l'équipe.
-- F4 : la famille peut signaler un message reçu (arnaque, menace).
-- =============================================================================

-- E1 ---------------------------------------------------------------------------
drop policy "le déclarant modifie son avis" on public.avis;
revoke update (
  nom_affiche, age, sexe, photo_path, description, description_audio_path,
  lieu_texte, departement, commune_id, disparu_le
) on public.avis from authenticated;

-- Défense en profondeur : pour une modification faite au nom d'une personne
-- (fonction RPC), un chemin de fichier doit être dans le dossier du déclarant.
create function prive.verifier_chemins_avis() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_declarant text;
begin
  if auth.uid() is null then
    return new;
  end if;
  select declarant_id::text into v_declarant from public.avis_prive where avis_id = new.id;
  if (new.photo_path is distinct from old.photo_path and new.photo_path is not null
        and split_part(new.photo_path, '/', 1) is distinct from v_declarant)
     or (new.description_audio_path is distinct from old.description_audio_path and new.description_audio_path is not null
        and split_part(new.description_audio_path, '/', 1) is distinct from v_declarant) then
    raise exception 'Fichier invalide.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function prive.verifier_chemins_avis() from public, anon, authenticated;
create trigger avis_chemins_fichiers before update of photo_path, description_audio_path on public.avis
  for each row execute function prive.verifier_chemins_avis();

-- La tâche des fichiers vérifie que chaque fichier est bien dans le dossier du déclarant.
grant select (avis_id, declarant_id) on public.avis_prive to service_role;
grant select (fictif) on public.avis to service_role;

-- M2 ---------------------------------------------------------------------------
revoke select on public.profiles from authenticated;
grant select (id, role, commissariat_id, banni, banni_le, created_at, updated_at) on public.profiles to authenticated;

-- F3 ---------------------------------------------------------------------------
drop policy "lecture du journal" on public.journal;
create policy "lecture du journal par l'équipe" on public.journal for select to authenticated
  using ((select prive.est_equipe()));

-- M3 et M6 ---------------------------------------------------------------------
insert into public.parametres (cle, valeur, description) values
  ('limite_fichiers_par_jour', '30',
   'Nombre maximal de fichiers (photos, messages vocaux) qu''un même compte peut envoyer par jour (heure du Bénin).')
on conflict (cle) do nothing;

-- Un fichier du stockage « avis » est-il utilisé par un avis (photo, versions réduites, vocal) ?
create function prive.fichier_avis_utilise(p_nom text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.avis a
     where p_nom in (
       a.photo_path, a.description_audio_path,
       regexp_replace(a.photo_path, '\.[a-z0-9]+$', '') || '-480.webp',
       regexp_replace(a.photo_path, '\.[a-z0-9]+$', '') || '-240.webp'))
$$;
revoke all on function prive.fichier_avis_utilise(text) from public, anon;
grant execute on function prive.fichier_avis_utilise(text) to authenticated;

-- Fichiers envoyés aujourd'hui par la personne connectée (tous stockages confondus).
create function prive.fichiers_du_jour_sous_limite() returns boolean
language sql stable security definer
set search_path = ''
as $$
  select count(*) < prive.limite_par_jour('limite_fichiers_par_jour', 30)
    from storage.objects
   where bucket_id in ('avis', 'informations')
     and (storage.foldername(name))[1] = auth.uid()::text
     and created_at >= prive.debut_jour_benin()
$$;
revoke all on function prive.fichiers_du_jour_sous_limite() from public, anon;
grant execute on function prive.fichiers_du_jour_sous_limite() to authenticated;

drop policy "avis : envoyer dans son dossier" on storage.objects;
drop policy "avis : remplacer ses fichiers" on storage.objects;
drop policy "avis : supprimer ses fichiers" on storage.objects;
drop policy "informations : envoyer dans son dossier" on storage.objects;
drop policy "informations : supprimer ses fichiers" on storage.objects;

create policy "avis : envoyer dans son dossier" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avis'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select prive.est_actif())
    and (select prive.fichiers_du_jour_sous_limite())
  );
create policy "avis : remplacer ses fichiers non publiés" on storage.objects for update to authenticated
  using (
    bucket_id = 'avis'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select prive.est_actif())
    and not prive.fichier_avis_utilise(name)
  )
  with check (bucket_id = 'avis' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avis : supprimer ses fichiers non publiés" on storage.objects for delete to authenticated
  using (
    bucket_id = 'avis'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select prive.est_actif())
    and not prive.fichier_avis_utilise(name)
  );
create policy "informations : envoyer dans son dossier" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'informations'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select prive.est_actif())
    and (select prive.fichiers_du_jour_sous_limite())
  );
create policy "informations : supprimer ses fichiers" on storage.objects for delete to authenticated
  using (
    bucket_id = 'informations'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select prive.est_actif())
  );

-- Fichiers du stockage « avis » envoyés il y a plus d'un jour et utilisés par aucun
-- avis (publication abandonnée) : supprimés par la tâche des fichiers.
create function public.fichiers_avis_orphelins(p_limite int default 100) returns setof text
language sql stable security definer
set search_path = ''
as $$
  select o.name from storage.objects o
   where o.bucket_id = 'avis'
     and o.created_at < now() - interval '1 day'
     and not prive.fichier_avis_utilise(o.name)
   order by o.created_at
   limit least(p_limite, 500)
$$;
revoke all on function public.fichiers_avis_orphelins(int) from public, anon, authenticated;
grant execute on function public.fichiers_avis_orphelins(int) to service_role;

-- E2 : adresses jetables refusées ---------------------------------------------
create function public.hook_avant_creation_compte(event jsonb) returns jsonb
language plpgsql stable
set search_path = ''
as $$
declare
  v_domaine text := lower(split_part(coalesce(event #>> '{user,email}', ''), '@', 2));
begin
  if v_domaine = any (array[
    'yopmail.com', 'yopmail.fr', 'yopmail.net', 'mailinator.com', 'guerrillamail.com', 'guerrillamail.net',
    'sharklasers.com', 'grr.la', '10minutemail.com', '10minutemail.net', 'temp-mail.org', 'tempmail.com',
    'tempmail.net', 'temp-mail.io', 'throwawaymail.com', 'trashmail.com', 'trashmail.de', 'getnada.com',
    'nada.email', 'maildrop.cc', 'dispostable.com', 'mailnesia.com', 'mintemail.com', 'mohmal.com',
    'emailondeck.com', 'fakeinbox.com', 'spamgourmet.com', 'jetable.org', 'mailcatch.com', 'tempail.com',
    'tempr.email', 'discard.email', 'mail.tm', 'mail.gw', 'moakt.com', 'byom.de', 'trash-mail.com',
    'spambox.us', 'burnermail.io', 'inboxkitten.com', 'mytemp.email', 'emailfake.com', 'crazymailing.com',
    'cuvox.de', 'armyspy.com', 'dayrep.com', 'einrot.com', 'fleckens.hu', 'gustr.com', 'jourrapide.com',
    'rhyta.com', 'superrito.com', 'teleworm.us', 'mailpoof.com', 'linshiyouxiang.net', 'tmail.ws'
  ]) then
    return jsonb_build_object('error', jsonb_build_object(
      'message', 'Adresse e-mail jetable refusée : utilisez votre adresse habituelle.',
      'http_code', 400));
  end if;
  return '{}'::jsonb;
end;
$$;
revoke all on function public.hook_avant_creation_compte(jsonb) from public, anon, authenticated;
grant execute on function public.hook_avant_creation_compte(jsonb) to supabase_auth_admin;

-- F4 : signaler un message reçu ---------------------------------------------------
alter table public.signalements
  add column information_id uuid references public.informations (id) on delete cascade;
drop index public.signalements_un_par_auteur;
create unique index signalements_un_par_auteur on public.signalements (avis_id, auteur_id) where information_id is null;
create unique index signalements_un_par_information on public.signalements (information_id) where information_id is not null;
grant select (information_id) on public.signalements to authenticated;

create function public.signaler_information(
  p_information uuid,
  p_motif public.motif_signalement,
  p_commentaire text default null
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_avis uuid;
begin
  select avis_id into v_avis from public.informations where id = p_information;
  if v_avis is null or not (prive.est_actif() and prive.est_declarant(v_avis)) then
    raise exception 'Action non autorisée.' using errcode = '42501';
  end if;
  insert into public.signalements (avis_id, information_id, motif, commentaire, auteur_id)
  values (v_avis, p_information, p_motif, nullif(btrim(p_commentaire), ''), auth.uid())
  on conflict (information_id) where information_id is not null do nothing;
end;
$$;
revoke all on function public.signaler_information(uuid, public.motif_signalement, text) from public, anon;
grant execute on function public.signaler_information(uuid, public.motif_signalement, text) to authenticated;

-- Décision de la modération sur un message signalé : classer ou transmettre à l'INF,
-- et bannir l'auteur du message si besoin. L'avis lui-même n'est pas touché.
create function public.traiter_signalement_information(
  p_signalement uuid,
  p_decision public.statut_signalement,
  p_bannir_auteur boolean default false,
  p_motif text default null
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_avis uuid;
  v_auteur uuid;
begin
  if not prive.est_equipe() then
    raise exception 'Action réservée à la modération.' using errcode = '42501';
  end if;
  if p_decision not in ('garde_en_ligne', 'transmis_inf') then
    raise exception 'Choisissez une décision.' using errcode = '22023';
  end if;
  update public.signalements set statut = p_decision, traite_par = auth.uid(), traite_le = now()
   where id = p_signalement and statut = 'nouveau' and information_id is not null
  returning avis_id into v_avis;
  if v_avis is null then
    raise exception 'Signalement introuvable ou déjà traité.' using errcode = 'P0002';
  end if;
  perform prive.journaliser(v_avis, 'signalement_traite',
    jsonb_build_object('signalement_id', p_signalement, 'decision', p_decision, 'motif', p_motif, 'message', true));
  if p_bannir_auteur then
    select i.auteur_id into v_auteur
      from public.signalements s join public.informations i on i.id = s.information_id
     where s.id = p_signalement;
    perform public.bannir(v_auteur, true, p_motif);
  end if;
end;
$$;
revoke all on function public.traiter_signalement_information(uuid, public.statut_signalement, boolean, text) from public, anon;
grant execute on function public.traiter_signalement_information(uuid, public.statut_signalement, boolean, text) to authenticated;

-- La décision groupée par avis ne concerne que les signalements de l'avis lui-même.
create or replace function public.traiter_signalements_avis(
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
    select id from public.signalements
     where avis_id = p_avis and statut = 'nouveau' and information_id is null
     order by created_at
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

-- La tâche des fichiers est aussi appelée quand des fichiers orphelins attendent la purge.
create or replace function prive.lancer_taches_fichiers() returns void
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
                  where fait_le is null and annule_le is null and a_faire_le <= now() and tentatives < 5)
     and not exists (select 1 from public.fichiers_avis_orphelins(1)) then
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
