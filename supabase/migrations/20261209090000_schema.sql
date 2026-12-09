-- =============================================================================
-- Disparus Bénin : schéma de données (première version)
-- Tables, types, contraintes et déclencheurs. Les règles d'accès (RLS) sont
-- dans la migration suivante.
-- =============================================================================

create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- Schéma interne : fonctions utilitaires, jamais exposé par l'API.
create schema if not exists prive;

-- -----------------------------------------------------------------------------
-- Types énumérés (les libellés affichés sont dans les fichiers de langue)
-- -----------------------------------------------------------------------------
create type public.role_utilisateur as enum ('public', 'moderateur', 'commissariat', 'admin');
create type public.sexe as enum ('feminin', 'masculin');
create type public.statut_avis as enum ('recherche', 'retrouve', 'retire');
create type public.niveau_confiance as enum ('proche', 'confirme', 'verification_demandee', 'verifie_police');
create type public.lien_personne as enum (
  'parent', 'enfant', 'conjoint', 'frere_soeur', 'autre_famille', 'ami', 'voisin', 'autre'
);
create type public.motif_signalement as enum ('faux_avis', 'harcelement', 'demande_argent', 'autre');
create type public.statut_signalement as enum ('nouveau', 'garde_en_ligne', 'avis_retire', 'transmis_inf');
create type public.action_journal as enum (
  'publication', 'modification', 'demande_verification', 'verification', 'verification_refusee',
  'retrait', 'remise_en_ligne', 'retrouve', 'signalement_traite', 'bannissement'
);

-- -----------------------------------------------------------------------------
-- Fonctions utilitaires
-- -----------------------------------------------------------------------------

-- unaccent n'est pas « immutable » : cette enveloppe permet de l'indexer.
create function prive.normaliser(texte text) returns text
language sql immutable parallel safe
set search_path = ''
as $$ select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(texte, ''))) $$;

create function prive.maj_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Référentiel géographique : 12 départements, 77 communes (rempli plus loin)
-- -----------------------------------------------------------------------------
create table public.departements (
  code text primary key,           -- ex. 'littoral'
  nom  text not null unique
);

create table public.communes (
  id          smallint generated always as identity primary key,
  departement text not null references public.departements (code),
  nom         text not null,
  unique (departement, nom)
);
create index communes_nom_idx on public.communes using gin (prive.normaliser(nom) extensions.gin_trgm_ops);

create table public.commissariats (
  id         uuid primary key default gen_random_uuid(),
  nom        text not null,
  commune_id smallint not null references public.communes (id),
  actif      boolean not null default true,
  created_at timestamptz not null default now()
);
create index commissariats_commune_idx on public.commissariats (commune_id);

-- -----------------------------------------------------------------------------
-- Profils : un par utilisateur Supabase (identité = numéro de téléphone)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  telephone       text unique,
  role            public.role_utilisateur not null default 'public',
  commissariat_id uuid references public.commissariats (id),
  banni           boolean not null default false,
  banni_le        timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint commissariat_si_role check ((role = 'commissariat') = (commissariat_id is not null))
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function prive.maj_updated_at();

-- Crée le profil dès qu'un numéro s'inscrit.
create function prive.creer_profil() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, telephone)
  values (new.id, case when new.phone is null or new.phone = '' then null else '+' || ltrim(new.phone, '+') end)
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger creer_profil after insert on auth.users
  for each row execute function prive.creer_profil();

-- Garde le numéro du profil à jour si l'utilisateur change de téléphone.
create function prive.synchroniser_telephone() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.profiles
     set telephone = case when new.phone is null or new.phone = '' then null else '+' || ltrim(new.phone, '+') end
   where id = new.id;
  return new;
end;
$$;
create trigger synchroniser_telephone after update of phone on auth.users
  for each row when (old.phone is distinct from new.phone)
  execute function prive.synchroniser_telephone();

-- -----------------------------------------------------------------------------
-- Avis : uniquement des données publiables. Ce qui relie l'avis à son
-- déclarant est dans avis_prive (jamais lisible par le public).
-- -----------------------------------------------------------------------------
create sequence public.avis_code_seq;

create table public.avis (
  id                uuid primary key default gen_random_uuid(),
  code              text not null unique,                -- ex. BJ-0418, sert d'URL courte
  nom_affiche       text not null check (char_length(btrim(nom_affiche)) between 2 and 80),
  age               smallint check (age between 0 and 120),
  sexe              public.sexe,
  photo_path        text,                                -- chemin dans le stockage « avis »
  description       text check (char_length(description) <= 2000),
  description_audio_path text,                           -- message vocal (tenue, circonstances)
  lieu_texte        text not null check (char_length(btrim(lieu_texte)) between 2 and 200),
  departement       text not null references public.departements (code),
  commune_id        smallint not null references public.communes (id),
  disparu_le        timestamptz not null,
  statut            public.statut_avis not null default 'recherche',
  confiance         public.niveau_confiance not null default 'confirme',
  commissariat_id   uuid references public.commissariats (id), -- commissariat sollicité / vérificateur
  retrouve_le       timestamptz,
  verifie_le        timestamptz,
  -- Prévu pour plus tard (hors MVP) : flux pour les télévisions et radios.
  diffusable_medias boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint retrouve_coherent check ((statut = 'retrouve') = (retrouve_le is not null)),
  constraint verification_coherente check (
    confiance not in ('verification_demandee', 'verifie_police') or commissariat_id is not null
  ),
  constraint disparu_dans_le_passe check (disparu_le <= created_at + interval '1 hour')
);

create index avis_liste_idx on public.avis (statut, created_at desc);
create index avis_commune_idx on public.avis (commune_id);
create index avis_commissariat_idx on public.avis (commissariat_id) where commissariat_id is not null;
create index avis_nom_idx on public.avis using gin (prive.normaliser(nom_affiche) extensions.gin_trgm_ops);

create trigger avis_updated_at before update on public.avis
  for each row execute function prive.maj_updated_at();

-- Code court et cohérence département / commune.
create function prive.avis_avant_insertion() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.code is null then
    new.code := 'BJ-' || lpad(nextval('public.avis_code_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;
create trigger avis_avant_insertion before insert on public.avis
  for each row execute function prive.avis_avant_insertion();

create function prive.verifier_commune() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.communes c where c.id = new.commune_id and c.departement = new.departement) then
    raise exception 'La commune ne fait pas partie du département choisi.' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger avis_verifier_commune before insert or update of commune_id, departement on public.avis
  for each row execute function prive.verifier_commune();

create table public.avis_prive (
  avis_id        uuid primary key references public.avis (id) on delete cascade,
  declarant_id   uuid not null references public.profiles (id),
  lien_declarant public.lien_personne not null,
  created_at     timestamptz not null default now()
);
create index avis_prive_declarant_idx on public.avis_prive (declarant_id);

-- -----------------------------------------------------------------------------
-- Informations envoyées par les témoins (lues seulement par la famille et
-- l'équipe de modération)
-- -----------------------------------------------------------------------------
create table public.informations (
  id         uuid primary key default gen_random_uuid(),
  avis_id    uuid not null references public.avis (id) on delete cascade,
  texte      text check (char_length(texte) <= 2000),
  audio_path text,                                  -- stockage « informations » (privé)
  lieu_texte text check (char_length(lieu_texte) <= 200),
  auteur_id  uuid not null default auth.uid() references public.profiles (id),
  anonyme    boolean not null default true,         -- l'identité du témoin n'est pas montrée à la famille
  lue_le     timestamptz,                           -- lue par la famille
  created_at timestamptz not null default now(),
  constraint contenu_present check (nullif(btrim(texte), '') is not null or audio_path is not null)
);
create index informations_avis_idx on public.informations (avis_id, created_at desc);
create index informations_auteur_jour_idx on public.informations (auteur_id, created_at);

-- -----------------------------------------------------------------------------
-- Signalements d'avis (faux avis, harcèlement, demande d'argent…)
-- -----------------------------------------------------------------------------
create table public.signalements (
  id          uuid primary key default gen_random_uuid(),
  avis_id     uuid not null references public.avis (id) on delete cascade,
  motif       public.motif_signalement not null,
  commentaire text check (char_length(commentaire) <= 1000),
  auteur_id   uuid not null default auth.uid() references public.profiles (id),
  statut      public.statut_signalement not null default 'nouveau',
  traite_par  uuid references public.profiles (id),
  traite_le   timestamptz,
  created_at  timestamptz not null default now()
);
create index signalements_file_idx on public.signalements (statut, created_at);
create index signalements_avis_idx on public.signalements (avis_id);
create index signalements_auteur_jour_idx on public.signalements (auteur_id, created_at);

-- -----------------------------------------------------------------------------
-- Journal : qui a fait quoi sur un avis (alimenté uniquement par les fonctions)
-- -----------------------------------------------------------------------------
create table public.journal (
  id         bigint generated always as identity primary key,
  avis_id    uuid references public.avis (id) on delete set null,
  acteur_id  uuid references public.profiles (id),
  action     public.action_journal not null,
  details    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index journal_avis_idx on public.journal (avis_id, created_at);
create index journal_acteur_jour_idx on public.journal (acteur_id, action, created_at);

-- -----------------------------------------------------------------------------
-- Prévu pour plus tard (hors MVP) : alertes SMS par zone
-- -----------------------------------------------------------------------------
create table public.abonnements_zone (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  commune_id smallint not null references public.communes (id),
  created_at timestamptz not null default now(),
  primary key (profile_id, commune_id)
);
