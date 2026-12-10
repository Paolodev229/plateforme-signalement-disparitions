-- =============================================================================
-- Étape 9 : connexion par code e-mail (en attendant WhatsApp).
--
-- L'identité peut être un numéro confirmé (SMS, plus tard WhatsApp) ou un e-mail
-- confirmé. Quand c'est un e-mail, le numéro de téléphone reste demandé comme
-- contact, sans être confirmé :
-- - avis_prive.telephone_contact : numéro du déclarant, pour la police et la modération ;
-- - informations.telephone_rappel : numéro du témoin qui accepte d'être rappelé.
-- Ces numéros ne sont jamais lisibles directement : seulement par telephone_declarant()
-- et telephone_temoin(), qui journalisent chaque consultation.
-- =============================================================================

-- 1. Profils : e-mail -----------------------------------------------------------
alter table public.profiles add column email text unique;

create or replace function prive.creer_profil() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, telephone, email)
  values (new.id,
          case when new.phone is null or new.phone = '' then null else '+' || ltrim(new.phone, '+') end,
          nullif(lower(btrim(new.email)), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create function prive.synchroniser_email() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.profiles set email = nullif(lower(btrim(new.email)), '') where id = new.id;
  return new;
end;
$$;
create trigger synchroniser_email after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function prive.synchroniser_email();
revoke all on function prive.creer_profil(), prive.synchroniser_email() from public, anon, authenticated;

-- 2. Numéros de contact (non confirmés) ----------------------------------------
alter table public.avis_prive add column telephone_contact text
  check (telephone_contact ~ '^\+22901[0-9]{8}$');
alter table public.informations add column telephone_rappel text
  check (telephone_rappel ~ '^\+22901[0-9]{8}$');
alter table public.informations add constraint rappel_avec_numero
  check (telephone_rappel is null or rappel_accepte);

-- Lecture colonne par colonne : les numéros restent hors de portée d'une requête directe.
revoke select on public.avis_prive from authenticated;
grant select (avis_id, declarant_id, lien_declarant, created_at, relance_photo_le) on public.avis_prive to authenticated;
revoke select on public.informations from authenticated;
grant select (id, avis_id, texte, audio_path, lieu_texte, auteur_id, anonyme, lue_le, created_at, rappel_accepte)
  on public.informations to authenticated;
grant insert (telephone_rappel) on public.informations to authenticated;

-- 3. Publication : numéro de contact ------------------------------------------
drop function public.publier_avis(text, smallint, public.sexe, text, text, smallint, timestamptz, public.lien_personne, text, text, text);
create function public.publier_avis(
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
  p_photo_path text default null,
  p_telephone_contact text default null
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
    raise exception 'Vous avez déjà publié % avis aujourd''hui. Réessayez demain.',
      prive.limite_avis_par_jour() using errcode = '53400';
  end if;

  -- Sans numéro confirmé (connexion par e-mail), un numéro de contact est obligatoire.
  if p_telephone_contact is null and (select telephone from public.profiles where id = auth.uid()) is null then
    raise exception 'Indiquez un numéro de téléphone où l''on peut vous joindre.' using errcode = '23514';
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

  insert into public.avis_prive (avis_id, declarant_id, lien_declarant, telephone_contact)
  values (v_avis.id, auth.uid(), p_lien, p_telephone_contact);

  perform prive.journaliser(v_avis.id, 'publication');
  return v_avis;
end;
$$;
revoke all on function public.publier_avis(text, smallint, public.sexe, text, text, smallint, timestamptz, public.lien_personne, text, text, text, text) from public, anon;
grant execute on function public.publier_avis(text, smallint, public.sexe, text, text, smallint, timestamptz, public.lien_personne, text, text, text, text) to authenticated;

-- 4. Consultation des numéros (journalisée) ------------------------------------
create or replace function public.telephone_temoin(p_information uuid) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_avis uuid;
  v_telephone text;
begin
  select i.avis_id, coalesce(i.telephone_rappel, p.telephone) into v_avis, v_telephone
    from public.informations i
    join public.profiles p on p.id = i.auteur_id
   where i.id = p_information and i.rappel_accepte;
  if v_avis is null or not (prive.est_actif() and prive.est_declarant(v_avis)) then
    raise exception 'Ce témoin n''a pas accepté d''être rappelé.' using errcode = '42501';
  end if;
  if v_telephone is null then
    raise exception 'Ce témoin n''a pas laissé de numéro.' using errcode = 'P0002';
  end if;
  perform prive.journaliser(v_avis, 'telephone_temoin_consulte', jsonb_build_object('information_id', p_information));
  return v_telephone;
end;
$$;

create or replace function public.telephone_declarant(p_avis uuid) returns text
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
  select coalesce(p.telephone, ap.telephone_contact) into v_telephone
    from public.avis_prive ap join public.profiles p on p.id = ap.declarant_id
   where ap.avis_id = p_avis;
  if v_telephone is null then
    raise exception 'Déclarant introuvable.' using errcode = 'P0002';
  end if;
  perform prive.journaliser(p_avis, 'telephone_declarant_consulte');
  return v_telephone;
end;
$$;
