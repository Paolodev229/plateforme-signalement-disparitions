-- =============================================================================
-- Photos en plusieurs tailles, avis fictifs, relance des familles sans photo.
--
-- - avis.photo_reduites : la photo existe aussi en WebP 480 px (fiche) et 240 px
--   (cartes), à côté du JPEG : « photo.jpg » → « photo-480.webp », « photo-240.webp ».
--   Le JPEG reste pour l'image d'aperçu WhatsApp (son générateur ne lit pas le WebP).
--   Le déplacement des photos (retrait, retrouvé) devra déplacer aussi ces deux
--   fichiers : tâche serveur de l'étape 8.
-- - avis.fictif : avis d'exemple (données de démonstration), signalé sur la fiche
--   et sur l'aperçu. Jamais modifiable par un déclarant (aucun droit d'écriture
--   direct sur « avis »).
-- - avis_prive.relance_photo_le : date du dernier rappel envoyé à la famille pour
--   ajouter la photo (« Photo à ajouter »). Le rappel lui-même viendra plus tard.
-- =============================================================================

alter table public.avis
  add column photo_reduites boolean not null default false,
  add column fictif boolean not null default false;

alter table public.avis_prive
  add column relance_photo_le timestamptz;

comment on column public.avis.photo_reduites is
  'Versions WebP 480 px et 240 px présentes à côté de photo_path (même nom, suffixes -480.webp et -240.webp).';
comment on column public.avis.fictif is 'Avis d''exemple, affiché avec la mention « Exemple fictif ».';
comment on column public.avis_prive.relance_photo_le is
  'Dernier rappel envoyé à la famille pour ajouter une photo (avis publié sans photo).';

-- Nouvelles colonnes ajoutées à la fin de la vue (create or replace l'exige).
create or replace view public.avis_affichage with (security_invoker = true) as
select
  a.id,
  a.code,
  a.nom_affiche,
  a.age,
  a.sexe,
  case
    when a.photo_archivee then null
    when a.statut = 'retrouve' and a.retrouve_le + prive.delai_photo_retrouve() < now() then null
    else a.photo_path
  end as photo_path,
  a.description,
  a.description_audio_path,
  a.lieu_texte,
  a.departement,
  d.nom as departement_nom,
  a.commune_id,
  c.nom as commune_nom,
  a.disparu_le,
  a.statut,
  a.confiance,
  k.nom as commissariat_nom,
  a.retrouve_le,
  a.verifie_le,
  a.created_at,
  prive.normaliser(a.nom_affiche || ' ' || c.nom || ' ' || a.lieu_texte) as recherche,
  a.photo_reduites,
  a.fictif
from public.avis a
join public.communes c on c.id = a.commune_id
join public.departements d on d.code = a.departement
left join public.commissariats k on k.id = a.commissariat_id;

-- publier_avis : note si les versions réduites de la photo ont été envoyées.
create or replace function public.publier_avis(
  p_nom_affiche text,
  p_age smallint,
  p_sexe public.sexe,
  p_lieu_texte text,
  p_departement text,
  p_commune_id smallint,
  p_disparu_le timestamptz,
  p_lien public.lien_personne,
  p_description text default null,
  p_description_audio_path text default null,
  p_photo_path text default null
) returns public.avis
language plpgsql security definer
set search_path = ''
as $$
declare
  v_avis public.avis;
  v_debut_jour timestamptz := date_trunc('day', now() at time zone 'Africa/Porto-Novo') at time zone 'Africa/Porto-Novo';
  v_base text := regexp_replace(p_photo_path, '\.[a-z0-9]+$', '');
begin
  if auth.uid() is null or not prive.est_actif() then
    raise exception 'Vous devez confirmer votre numéro pour publier un avis.' using errcode = '42501';
  end if;

  -- Un verrou par déclarant : deux envois simultanés ne contournent pas la limite.
  perform pg_advisory_xact_lock(hashtext('publier_avis:' || auth.uid()::text));
  if (select count(*) from public.avis_prive
       where declarant_id = auth.uid() and created_at >= v_debut_jour) >= prive.limite_avis_par_jour() then
    raise exception 'Vous avez déjà publié % avis aujourd''hui avec ce numéro. Réessayez demain.',
      prive.limite_avis_par_jour() using errcode = '53400';
  end if;

  if nullif(btrim(p_description), '') is null and p_description_audio_path is null then
    raise exception 'Ajoutez une description écrite ou un message vocal.' using errcode = '23514';
  end if;
  if (p_photo_path is not null and split_part(p_photo_path, '/', 1) <> auth.uid()::text)
     or (p_description_audio_path is not null and split_part(p_description_audio_path, '/', 1) <> auth.uid()::text) then
    raise exception 'Fichier invalide.' using errcode = '42501';
  end if;
  if (p_photo_path is not null and not exists (select 1 from storage.objects where bucket_id = 'avis' and name = p_photo_path))
     or (p_description_audio_path is not null
         and not exists (select 1 from storage.objects where bucket_id = 'avis' and name = p_description_audio_path)) then
    raise exception 'Fichier introuvable : renvoyez la photo ou le message.' using errcode = 'P0002';
  end if;

  insert into public.avis (
    nom_affiche, age, sexe, photo_path, photo_reduites, description, description_audio_path,
    lieu_texte, departement, commune_id, disparu_le, statut, confiance
  ) values (
    btrim(p_nom_affiche), p_age, p_sexe, p_photo_path,
    p_photo_path is not null
      and (select count(*) from storage.objects
            where bucket_id = 'avis' and name in (v_base || '-480.webp', v_base || '-240.webp')) = 2,
    nullif(btrim(p_description), ''), p_description_audio_path,
    btrim(p_lieu_texte), p_departement, p_commune_id, p_disparu_le, 'recherche', 'proche'
  ) returning * into v_avis;

  insert into public.avis_prive (avis_id, declarant_id, lien_declarant)
  values (v_avis.id, auth.uid(), p_lien);

  perform prive.journaliser(v_avis.id, 'publication');
  return v_avis;
end;
$$;
revoke all on function public.publier_avis(text, smallint, public.sexe, text, text, smallint, timestamptz, public.lien_personne, text, text, text) from public, anon;
grant execute on function public.publier_avis(text, smallint, public.sexe, text, text, smallint, timestamptz, public.lien_personne, text, text, text) to authenticated;
