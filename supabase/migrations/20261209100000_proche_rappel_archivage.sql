-- =============================================================================
-- Décisions de fin d'étape 2 :
-- 1. Niveau de base d'un avis = « proche » (affiché « Signalé par un proche »).
--    « confirme » est réservé à une confirmation par une deuxième personne (plus tard).
-- 2. Case « J'accepte que la famille me rappelle » sur les informations.
-- 3. Fichiers : au retrait, photo et audio passent dans un espace privé lisible
--    par la modération ; pour un avis retrouvé, la photo publique est retirée
--    après un délai paramétrable (7 jours). Le déplacement des fichiers est fait
--    par une tâche serveur (étape 8) à partir de la file « taches_fichiers ».
-- 4. Vue d'affichage publique « avis_affichage ».
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Niveau « proche » par défaut
-- -----------------------------------------------------------------------------
alter table public.avis alter column confiance set default 'proche';
alter table public.avis add column confiance_avant_verification public.niveau_confiance;

update public.avis set confiance = 'proche' where confiance = 'confirme';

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
begin
  if auth.uid() is null or not prive.est_actif() then
    raise exception 'Vous devez confirmer votre numéro pour publier un avis.' using errcode = '42501';
  end if;
  if nullif(btrim(p_description), '') is null and p_description_audio_path is null then
    raise exception 'Ajoutez une description écrite ou un message vocal.' using errcode = '23514';
  end if;
  if (p_photo_path is not null and split_part(p_photo_path, '/', 1) <> auth.uid()::text)
     or (p_description_audio_path is not null and split_part(p_description_audio_path, '/', 1) <> auth.uid()::text) then
    raise exception 'Fichier invalide.' using errcode = '42501';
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

create or replace function public.demander_verification(p_avis uuid, p_commissariat uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not (prive.est_actif() and prive.est_declarant(p_avis)) then
    raise exception 'Action non autorisée.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.commissariats where id = p_commissariat and actif) then
    raise exception 'Commissariat inconnu.' using errcode = 'P0002';
  end if;
  update public.avis
     set confiance_avant_verification = confiance,
         confiance = 'verification_demandee',
         commissariat_id = p_commissariat
   where id = p_avis and statut = 'recherche' and confiance in ('proche', 'confirme');
  if not found then
    raise exception 'La vérification ne peut pas être demandée pour cet avis.' using errcode = 'P0002';
  end if;
  perform prive.journaliser(p_avis, 'demande_verification', jsonb_build_object('commissariat_id', p_commissariat));
end;
$$;

-- En cas de refus, l'avis revient au niveau qu'il avait avant la demande.
create or replace function public.refuser_verification(p_avis uuid, p_motif text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_commissariat uuid := prive.mon_commissariat();
begin
  if v_commissariat is null then
    raise exception 'Action réservée aux commissariats.' using errcode = '42501';
  end if;
  update public.avis
     set confiance = coalesce(confiance_avant_verification, 'proche'),
         confiance_avant_verification = null,
         commissariat_id = null
   where id = p_avis and commissariat_id = v_commissariat and confiance = 'verification_demandee';
  if not found then
    raise exception 'Cet avis n''attend pas de vérification de votre commissariat.' using errcode = 'P0002';
  end if;
  perform prive.journaliser(p_avis, 'verification_refusee',
    jsonb_build_object('commissariat_id', v_commissariat, 'motif', p_motif));
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. « J'accepte que la famille me rappelle »
-- -----------------------------------------------------------------------------
alter type public.action_journal add value if not exists 'telephone_temoin_consulte';

alter table public.informations add column rappel_accepte boolean not null default false;
grant insert (rappel_accepte) on public.informations to authenticated;

-- La famille obtient le numéro du témoin seulement s'il a accepté d'être rappelé.
-- Chaque consultation est inscrite au journal.
create function public.telephone_temoin(p_information uuid) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_avis uuid;
  v_telephone text;
begin
  select i.avis_id, p.telephone into v_avis, v_telephone
    from public.informations i
    join public.profiles p on p.id = i.auteur_id
   where i.id = p_information and i.rappel_accepte;
  if v_avis is null or not (prive.est_actif() and prive.est_declarant(v_avis)) then
    raise exception 'Ce témoin n''a pas accepté d''être rappelé.' using errcode = '42501';
  end if;
  perform prive.journaliser(v_avis, 'telephone_temoin_consulte', jsonb_build_object('information_id', p_information));
  return v_telephone;
end;
$$;
revoke all on function public.telephone_temoin(uuid) from public, anon;
grant execute on function public.telephone_temoin(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Paramètres et archivage des fichiers
-- -----------------------------------------------------------------------------
create table public.parametres (
  cle         text primary key,
  valeur      jsonb not null,
  description text not null,
  updated_at  timestamptz not null default now()
);
alter table public.parametres enable row level security;
grant select on public.parametres to authenticated;
create policy "lecture par l'équipe" on public.parametres for select to authenticated
  using ((select prive.est_equipe()));

insert into public.parametres (cle, valeur, description) values
  ('delai_photo_retrouve_jours', '7',
   'Nombre de jours après « retrouvé » avant de retirer la photo publique de l''avis.');

create function prive.delai_photo_retrouve() returns interval
language sql stable security definer
set search_path = ''
as $$
  select make_interval(days => coalesce((select (valeur #>> '{}')::int from public.parametres
                                         where cle = 'delai_photo_retrouve_jours'), 7))
$$;
revoke all on function prive.delai_photo_retrouve() from public;
grant execute on function prive.delai_photo_retrouve() to anon, authenticated;

-- Espace privé : fichiers des avis retirés et photos d'avis retrouvés.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('archives', 'archives', false, 3145728,
   array['image/jpeg', 'image/webp', 'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac'])
on conflict (id) do nothing;

create policy "archives : lecture par la modération" on storage.objects for select to authenticated
  using (bucket_id = 'archives' and (select prive.est_equipe()));

-- File des déplacements de fichiers à faire par la tâche serveur (étape 8).
create type public.tache_fichier as enum ('archiver', 'restaurer', 'retirer_photo_retrouve');

create table public.taches_fichiers (
  id           bigint generated always as identity primary key,
  avis_id      uuid not null references public.avis (id) on delete cascade,
  tache        public.tache_fichier not null,
  a_faire_le   timestamptz not null default now(),
  fait_le      timestamptz,
  annule_le    timestamptz,
  tentatives   smallint not null default 0,
  erreur       text,
  created_at   timestamptz not null default now()
);
create index taches_fichiers_a_faire_idx on public.taches_fichiers (a_faire_le)
  where fait_le is null and annule_le is null;
create index taches_fichiers_avis_idx on public.taches_fichiers (avis_id);
-- Aucune règle d'accès : seule la tâche serveur (clé secrète) lit cette table.
alter table public.taches_fichiers enable row level security;

alter table public.avis add column photo_archivee boolean not null default false;

create function prive.planifier_taches_fichiers() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.photo_path is null and new.description_audio_path is null then
    return null;
  end if;

  -- Toute tâche en attente pour cet avis devient caduque.
  update public.taches_fichiers set annule_le = now()
   where avis_id = new.id and fait_le is null and annule_le is null;

  if new.statut = 'retire' then
    insert into public.taches_fichiers (avis_id, tache) values (new.id, 'archiver');
  elsif old.statut = 'retire' then
    insert into public.taches_fichiers (avis_id, tache) values (new.id, 'restaurer');
  end if;

  if new.statut = 'retrouve' and new.photo_path is not null then
    insert into public.taches_fichiers (avis_id, tache, a_faire_le)
    values (new.id, 'retirer_photo_retrouve', new.retrouve_le + prive.delai_photo_retrouve());
  end if;
  return null;
end;
$$;
revoke all on function prive.planifier_taches_fichiers() from public, anon, authenticated;

create trigger avis_planifier_taches_fichiers after update of statut on public.avis
  for each row when (old.statut is distinct from new.statut)
  execute function prive.planifier_taches_fichiers();

-- -----------------------------------------------------------------------------
-- 4. Vue d'affichage publique (lue avec les droits de la personne : RLS appliquée)
-- -----------------------------------------------------------------------------
create view public.avis_affichage with (security_invoker = true) as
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
  prive.normaliser(a.nom_affiche || ' ' || c.nom || ' ' || a.lieu_texte) as recherche
from public.avis a
join public.communes c on c.id = a.commune_id
join public.departements d on d.code = a.departement
left join public.commissariats k on k.id = a.commissariat_id;

grant select on public.avis_affichage to anon, authenticated;
