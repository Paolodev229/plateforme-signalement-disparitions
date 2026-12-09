-- =============================================================================
-- Étape 6 : limite d'avis publiés par numéro et par jour (jour du Bénin, UTC+1),
-- et vérification que la photo et le message vocal ont bien été envoyés.
-- La limite est un paramètre modifiable sans redéployer.
-- =============================================================================

insert into public.parametres (cle, valeur, description) values
  ('limite_avis_par_jour', '3',
   'Nombre maximal d''avis qu''un même numéro peut publier par jour (heure du Bénin).');

create function prive.limite_avis_par_jour() returns int
language sql stable security definer
set search_path = ''
as $$
  select coalesce((select (valeur #>> '{}')::int from public.parametres where cle = 'limite_avis_par_jour'), 3)
$$;
revoke all on function prive.limite_avis_par_jour() from public, anon, authenticated;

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
    nom_affiche, age, sexe, photo_path, description, description_audio_path,
    lieu_texte, departement, commune_id, disparu_le, statut, confiance
  ) values (
    btrim(p_nom_affiche), p_age, p_sexe, p_photo_path, nullif(btrim(p_description), ''), p_description_audio_path,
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
