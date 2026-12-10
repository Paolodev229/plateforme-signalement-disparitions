-- =============================================================================
-- Étape 7 : témoins, signalements et « Mes avis ».
--
-- - Limites par numéro et par jour (heure du Bénin) sur les informations et les
--   signalements, modifiables sans redéployer. Vérifiées par un déclencheur
--   avant insertion (les insertions passent directement par l'API, sous RLS).
-- - Un seul signalement par personne et par avis.
-- - ajouter_photo : le déclarant ajoute la photo d'un avis publié sans photo.
-- =============================================================================

insert into public.parametres (cle, valeur, description) values
  ('limite_informations_par_jour', '10',
   'Nombre maximal d''informations qu''un même numéro peut envoyer par jour (heure du Bénin).'),
  ('limite_signalements_par_jour', '5',
   'Nombre maximal d''avis qu''un même numéro peut signaler par jour (heure du Bénin).');

create function prive.limite_par_jour(p_cle text, p_defaut int) returns int
language sql stable security definer
set search_path = ''
as $$
  select coalesce((select (valeur #>> '{}')::int from public.parametres where cle = p_cle), p_defaut)
$$;
revoke all on function prive.limite_par_jour(text, int) from public, anon, authenticated;

create function prive.debut_jour_benin() returns timestamptz
language sql stable
set search_path = ''
as $$ select date_trunc('day', now() at time zone 'Africa/Porto-Novo') at time zone 'Africa/Porto-Novo' $$;
revoke all on function prive.debut_jour_benin() from public, anon, authenticated;

-- Avant chaque information ou signalement : limite du jour, avec un verrou par
-- auteur pour que deux envois simultanés ne la contournent pas.
create function prive.verifier_limite_jour() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_limite int;
  v_nombre int;
begin
  perform pg_advisory_xact_lock(hashtext(tg_table_name || ':' || new.auteur_id::text));
  if tg_table_name = 'informations' then
    v_limite := prive.limite_par_jour('limite_informations_par_jour', 10);
    select count(*) into v_nombre from public.informations
     where auteur_id = new.auteur_id and created_at >= prive.debut_jour_benin();
  else
    v_limite := prive.limite_par_jour('limite_signalements_par_jour', 5);
    select count(*) into v_nombre from public.signalements
     where auteur_id = new.auteur_id and created_at >= prive.debut_jour_benin();
  end if;
  if v_nombre >= v_limite then
    raise exception 'Limite du jour atteinte (%). Réessayez demain.', v_limite using errcode = '53400';
  end if;
  return new;
end;
$$;
revoke all on function prive.verifier_limite_jour() from public, anon, authenticated;

create trigger informations_limite_jour before insert on public.informations
  for each row execute function prive.verifier_limite_jour();
create trigger signalements_limite_jour before insert on public.signalements
  for each row execute function prive.verifier_limite_jour();

-- Un seul signalement par personne et par avis (« déjà signalé » : code 23505).
create unique index signalements_un_par_auteur on public.signalements (avis_id, auteur_id);

-- Le déclarant ajoute la photo d'un avis publié sans photo (« Photo à ajouter »).
create function public.ajouter_photo(p_avis uuid, p_photo_path text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_base text := regexp_replace(p_photo_path, '\.[a-z0-9]+$', '');
begin
  if not (prive.est_actif() and prive.est_declarant(p_avis)) then
    raise exception 'Action non autorisée.' using errcode = '42501';
  end if;
  if split_part(p_photo_path, '/', 1) <> auth.uid()::text then
    raise exception 'Fichier invalide.' using errcode = '42501';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'avis' and name = p_photo_path) then
    raise exception 'Fichier introuvable : renvoyez la photo.' using errcode = 'P0002';
  end if;
  update public.avis
     set photo_path = p_photo_path,
         photo_reduites = (select count(*) from storage.objects
                            where bucket_id = 'avis' and name in (v_base || '-480.webp', v_base || '-240.webp')) = 2
   where id = p_avis and statut = 'recherche' and photo_path is null;
  if not found then
    raise exception 'La photo ne peut pas être ajoutée à cet avis.' using errcode = 'P0002';
  end if;
  update public.avis_prive set relance_photo_le = null where avis_id = p_avis;
end;
$$;
revoke all on function public.ajouter_photo(uuid, text) from public, anon;
grant execute on function public.ajouter_photo(uuid, text) to authenticated;
