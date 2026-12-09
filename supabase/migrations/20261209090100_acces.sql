-- =============================================================================
-- Règles d'accès : Row Level Security, droits par colonne et fonctions
-- d'action. Principe : tout est fermé, puis on ouvre précisément.
--
-- - Le public lit les avis « recherche » et « retrouve » (table avis = données
--   publiables uniquement).
-- - Seul le déclarant modifie le contenu de son avis.
-- - Les changements d'état (retrouvé, vérification, retrait, bannissement)
--   passent par des fonctions qui contrôlent le rôle et écrivent le journal.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Fonctions de contrôle (schéma interne)
-- -----------------------------------------------------------------------------
create function prive.mon_role() returns public.role_utilisateur
language sql stable security definer
set search_path = ''
as $$ select role from public.profiles where id = auth.uid() and not banni $$;

create function prive.est_equipe() returns boolean
language sql stable security definer
set search_path = ''
as $$ select coalesce(prive.mon_role() in ('moderateur', 'admin'), false) $$;

create function prive.mon_commissariat() returns uuid
language sql stable security definer
set search_path = ''
as $$ select commissariat_id from public.profiles where id = auth.uid() and role = 'commissariat' and not banni $$;

create function prive.est_actif() returns boolean
language sql stable security definer
set search_path = ''
as $$ select exists (select 1 from public.profiles where id = auth.uid() and not banni) $$;

create function prive.est_declarant(p_avis uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$ select exists (select 1 from public.avis_prive where avis_id = p_avis and declarant_id = auth.uid()) $$;

create function prive.journaliser(p_avis uuid, p_action public.action_journal, p_details jsonb default '{}')
returns void
language sql security definer
set search_path = ''
as $$ insert into public.journal (avis_id, acteur_id, action, details) values (p_avis, auth.uid(), p_action, p_details) $$;

revoke all on all functions in schema prive from public, anon, authenticated;
grant usage on schema prive to anon, authenticated;
grant execute on function
  prive.mon_role(), prive.est_equipe(), prive.mon_commissariat(), prive.est_actif(),
  prive.est_declarant(uuid), prive.normaliser(text)
to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Droits de base : on retire tout ce que Supabase accorde par défaut
-- -----------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

alter table public.departements     enable row level security;
alter table public.communes         enable row level security;
alter table public.commissariats    enable row level security;
alter table public.profiles         enable row level security;
alter table public.avis             enable row level security;
alter table public.avis_prive       enable row level security;
alter table public.informations     enable row level security;
alter table public.signalements     enable row level security;
alter table public.journal          enable row level security;
alter table public.abonnements_zone enable row level security;

-- -----------------------------------------------------------------------------
-- Référentiels : lecture pour tous
-- -----------------------------------------------------------------------------
grant select on public.departements, public.communes to anon, authenticated;
create policy "lecture publique" on public.departements for select to anon, authenticated using (true);
create policy "lecture publique" on public.communes for select to anon, authenticated using (true);

grant select on public.commissariats to anon, authenticated;
create policy "lecture des commissariats actifs" on public.commissariats for select to anon, authenticated
  using (actif or prive.est_equipe());

-- -----------------------------------------------------------------------------
-- Profils : chacun lit le sien ; l'équipe lit tout. Aucune modification
-- directe (rôle et bannissement passent par les fonctions).
-- -----------------------------------------------------------------------------
grant select on public.profiles to authenticated;
create policy "lire son profil" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select prive.est_equipe()));

-- -----------------------------------------------------------------------------
-- Avis
-- -----------------------------------------------------------------------------
grant select on public.avis to anon, authenticated;

create policy "lecture publique des avis" on public.avis for select to anon, authenticated
  using (statut in ('recherche', 'retrouve'));

create policy "le déclarant lit ses avis" on public.avis for select to authenticated
  using ((select prive.est_declarant(id)));

create policy "l'équipe lit tous les avis" on public.avis for select to authenticated
  using ((select prive.est_equipe()));

create policy "le commissariat lit les avis qui le sollicitent" on public.avis for select to authenticated
  using (commissariat_id is not null and commissariat_id = (select prive.mon_commissariat()));

-- Le déclarant ne modifie que le contenu, tant que l'avis est en recherche.
grant update (
  nom_affiche, age, sexe, photo_path, description, description_audio_path,
  lieu_texte, departement, commune_id, disparu_le
) on public.avis to authenticated;

create policy "le déclarant modifie son avis" on public.avis for update to authenticated
  using (statut = 'recherche' and (select prive.est_actif()) and (select prive.est_declarant(id)))
  with check (statut = 'recherche');

create function prive.journaliser_modification() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  -- Seuls les changements de contenu sont journalisés ici ; les changements
  -- d'état sont journalisés par les fonctions d'action.
  if (old.nom_affiche, old.age, old.sexe, old.photo_path, old.description, old.description_audio_path,
      old.lieu_texte, old.departement, old.commune_id, old.disparu_le)
     is distinct from
     (new.nom_affiche, new.age, new.sexe, new.photo_path, new.description, new.description_audio_path,
      new.lieu_texte, new.departement, new.commune_id, new.disparu_le) then
    perform prive.journaliser(new.id, 'modification');
  end if;
  return null;
end;
$$;
create trigger avis_journal_modification after update on public.avis
  for each row execute function prive.journaliser_modification();

-- avis_prive : le déclarant et l'équipe uniquement.
grant select on public.avis_prive to authenticated;
create policy "le déclarant et l'équipe" on public.avis_prive for select to authenticated
  using (declarant_id = (select auth.uid()) or (select prive.est_equipe()));

-- -----------------------------------------------------------------------------
-- Informations des témoins
-- -----------------------------------------------------------------------------
grant select on public.informations to authenticated;
grant insert (avis_id, texte, audio_path, lieu_texte, anonyme) on public.informations to authenticated;
grant update (lue_le) on public.informations to authenticated;

create policy "un témoin envoie une information" on public.informations for insert to authenticated
  with check (
    auteur_id = (select auth.uid())
    and (select prive.est_actif())
    and exists (select 1 from public.avis a where a.id = avis_id and a.statut = 'recherche')
  );

create policy "lecture par la famille, l'auteur et l'équipe" on public.informations for select to authenticated
  using (
    auteur_id = (select auth.uid())
    or (select prive.est_declarant(avis_id))
    or (select prive.est_equipe())
  );

create policy "la famille marque comme lue" on public.informations for update to authenticated
  using ((select prive.est_declarant(avis_id)))
  with check ((select prive.est_declarant(avis_id)));

-- -----------------------------------------------------------------------------
-- Signalements
-- -----------------------------------------------------------------------------
grant select on public.signalements to authenticated;
grant insert (avis_id, motif, commentaire) on public.signalements to authenticated;

create policy "signaler un avis visible" on public.signalements for insert to authenticated
  with check (
    auteur_id = (select auth.uid())
    and (select prive.est_actif())
    and exists (select 1 from public.avis a where a.id = avis_id and a.statut in ('recherche', 'retrouve'))
  );

create policy "lecture par l'auteur et l'équipe" on public.signalements for select to authenticated
  using (auteur_id = (select auth.uid()) or (select prive.est_equipe()));

-- -----------------------------------------------------------------------------
-- Journal : lecture par l'équipe et par le déclarant de l'avis ; écriture
-- uniquement par les fonctions.
-- -----------------------------------------------------------------------------
grant select on public.journal to authenticated;
create policy "lecture du journal" on public.journal for select to authenticated
  using ((select prive.est_equipe()) or (avis_id is not null and (select prive.est_declarant(avis_id))));

-- -----------------------------------------------------------------------------
-- Abonnements de zone (prévu, hors MVP) : chacun gère les siens
-- -----------------------------------------------------------------------------
grant select, insert, delete on public.abonnements_zone to authenticated;
create policy "gérer ses abonnements" on public.abonnements_zone for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()) and (select prive.est_actif()));

-- =============================================================================
-- Fonctions d'action (appelées depuis l'application par RPC)
-- =============================================================================

-- Publication d'un avis par une personne au numéro confirmé.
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
  -- Les fichiers doivent appartenir à la personne qui publie.
  if (p_photo_path is not null and split_part(p_photo_path, '/', 1) <> auth.uid()::text)
     or (p_description_audio_path is not null and split_part(p_description_audio_path, '/', 1) <> auth.uid()::text) then
    raise exception 'Fichier invalide.' using errcode = '42501';
  end if;

  insert into public.avis (
    nom_affiche, age, sexe, photo_path, description, description_audio_path,
    lieu_texte, departement, commune_id, disparu_le, statut, confiance
  ) values (
    btrim(p_nom_affiche), p_age, p_sexe, p_photo_path, nullif(btrim(p_description), ''), p_description_audio_path,
    btrim(p_lieu_texte), p_departement, p_commune_id, p_disparu_le, 'recherche', 'confirme'
  ) returning * into v_avis;

  insert into public.avis_prive (avis_id, declarant_id, lien_declarant)
  values (v_avis.id, auth.uid(), p_lien);

  perform prive.journaliser(v_avis.id, 'publication');
  return v_avis;
end;
$$;

-- Le déclarant (ou l'équipe) indique que la personne est retrouvée.
create function public.marquer_retrouve(p_avis uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not ((prive.est_actif() and prive.est_declarant(p_avis)) or prive.est_equipe()) then
    raise exception 'Action non autorisée.' using errcode = '42501';
  end if;
  update public.avis set statut = 'retrouve', retrouve_le = now()
   where id = p_avis and statut = 'recherche';
  if not found then
    raise exception 'Cet avis n''est plus en recherche.' using errcode = 'P0002';
  end if;
  perform prive.journaliser(p_avis, 'retrouve');
end;
$$;

-- Le déclarant demande la vérification à un commissariat.
create function public.demander_verification(p_avis uuid, p_commissariat uuid) returns void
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
  update public.avis set confiance = 'verification_demandee', commissariat_id = p_commissariat
   where id = p_avis and statut = 'recherche' and confiance in ('proche', 'confirme');
  if not found then
    raise exception 'La vérification ne peut pas être demandée pour cet avis.' using errcode = 'P0002';
  end if;
  perform prive.journaliser(p_avis, 'demande_verification', jsonb_build_object('commissariat_id', p_commissariat));
end;
$$;

-- Le commissariat sollicité valide (badge « Vérifié police »).
create function public.valider_verification(p_avis uuid, p_controles jsonb default '{}') returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_commissariat uuid := prive.mon_commissariat();
begin
  if v_commissariat is null then
    raise exception 'Action réservée aux commissariats.' using errcode = '42501';
  end if;
  update public.avis set confiance = 'verifie_police', verifie_le = now()
   where id = p_avis and commissariat_id = v_commissariat and confiance = 'verification_demandee';
  if not found then
    raise exception 'Cet avis n''attend pas de vérification de votre commissariat.' using errcode = 'P0002';
  end if;
  perform prive.journaliser(p_avis, 'verification', jsonb_build_object('controles', coalesce(p_controles, '{}')));
end;
$$;

-- Le commissariat sollicité refuse : l'avis revient au niveau « numéro confirmé ».
create function public.refuser_verification(p_avis uuid, p_motif text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_commissariat uuid := prive.mon_commissariat();
begin
  if v_commissariat is null then
    raise exception 'Action réservée aux commissariats.' using errcode = '42501';
  end if;
  update public.avis set confiance = 'confirme', commissariat_id = null
   where id = p_avis and commissariat_id = v_commissariat and confiance = 'verification_demandee';
  if not found then
    raise exception 'Cet avis n''attend pas de vérification de votre commissariat.' using errcode = 'P0002';
  end if;
  perform prive.journaliser(p_avis, 'verification_refusee',
    jsonb_build_object('commissariat_id', v_commissariat, 'motif', p_motif));
end;
$$;

-- Modération : retirer un avis.
create function public.retirer_avis(p_avis uuid, p_motif text) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not prive.est_equipe() then
    raise exception 'Action réservée à la modération.' using errcode = '42501';
  end if;
  update public.avis set statut = 'retire' where id = p_avis and statut <> 'retire';
  if not found then
    raise exception 'Avis introuvable ou déjà retiré.' using errcode = 'P0002';
  end if;
  perform prive.journaliser(p_avis, 'retrait', jsonb_build_object('motif', p_motif));
end;
$$;

-- Modération : remettre en ligne un avis retiré par erreur.
create function public.remettre_en_ligne(p_avis uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not prive.est_equipe() then
    raise exception 'Action réservée à la modération.' using errcode = '42501';
  end if;
  update public.avis
     set statut = case when retrouve_le is null then 'recherche'::public.statut_avis else 'retrouve' end
   where id = p_avis and statut = 'retire';
  if not found then
    raise exception 'Cet avis n''est pas retiré.' using errcode = 'P0002';
  end if;
  perform prive.journaliser(p_avis, 'remise_en_ligne');
end;
$$;

-- Modération : bannir (ou réintégrer) une personne. Seul un admin touche à l'équipe.
create function public.bannir(p_profile uuid, p_banni boolean default true, p_motif text default null) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_role public.role_utilisateur;
begin
  if not prive.est_equipe() then
    raise exception 'Action réservée à la modération.' using errcode = '42501';
  end if;
  if p_profile = auth.uid() then
    raise exception 'Vous ne pouvez pas vous bannir vous-même.' using errcode = '42501';
  end if;
  select role into v_role from public.profiles where id = p_profile;
  if v_role is null then
    raise exception 'Profil introuvable.' using errcode = 'P0002';
  end if;
  if v_role <> 'public' and prive.mon_role() <> 'admin' then
    raise exception 'Seul un admin peut bannir un membre de l''équipe ou un commissariat.' using errcode = '42501';
  end if;
  update public.profiles set banni = p_banni, banni_le = case when p_banni then now() end where id = p_profile;
  perform prive.journaliser(null, 'bannissement',
    jsonb_build_object('profile_id', p_profile, 'banni', p_banni, 'motif', p_motif));
end;
$$;

-- Modération : traiter un signalement.
create function public.traiter_signalement(
  p_signalement uuid,
  p_decision public.statut_signalement,
  p_bannir_declarant boolean default false,
  p_motif text default null
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_avis uuid;
  v_declarant uuid;
begin
  if not prive.est_equipe() then
    raise exception 'Action réservée à la modération.' using errcode = '42501';
  end if;
  if p_decision = 'nouveau' then
    raise exception 'Choisissez une décision.' using errcode = '22023';
  end if;
  update public.signalements set statut = p_decision, traite_par = auth.uid(), traite_le = now()
   where id = p_signalement and statut = 'nouveau'
  returning avis_id into v_avis;
  if v_avis is null then
    raise exception 'Signalement introuvable ou déjà traité.' using errcode = 'P0002';
  end if;

  if p_decision = 'avis_retire' then
    update public.avis set statut = 'retire' where id = v_avis and statut <> 'retire';
    if found then
      perform prive.journaliser(v_avis, 'retrait', jsonb_build_object('motif', p_motif, 'signalement_id', p_signalement));
    end if;
  end if;

  perform prive.journaliser(v_avis, 'signalement_traite',
    jsonb_build_object('signalement_id', p_signalement, 'decision', p_decision, 'motif', p_motif));

  if p_bannir_declarant then
    select declarant_id into v_declarant from public.avis_prive where avis_id = v_avis;
    perform public.bannir(v_declarant, true, p_motif);
  end if;
end;
$$;

-- Les fonctions d'action ne sont appelables que par une personne connectée.
revoke all on function
  public.publier_avis(text, smallint, public.sexe, text, text, smallint, timestamptz, public.lien_personne, text, text, text),
  public.marquer_retrouve(uuid),
  public.demander_verification(uuid, uuid),
  public.valider_verification(uuid, jsonb),
  public.refuser_verification(uuid, text),
  public.retirer_avis(uuid, text),
  public.remettre_en_ligne(uuid),
  public.bannir(uuid, boolean, text),
  public.traiter_signalement(uuid, public.statut_signalement, boolean, text)
from public, anon;

grant execute on function
  public.publier_avis(text, smallint, public.sexe, text, text, smallint, timestamptz, public.lien_personne, text, text, text),
  public.marquer_retrouve(uuid),
  public.demander_verification(uuid, uuid),
  public.valider_verification(uuid, jsonb),
  public.refuser_verification(uuid, text),
  public.retirer_avis(uuid, text),
  public.remettre_en_ligne(uuid),
  public.bannir(uuid, boolean, text),
  public.traiter_signalement(uuid, public.statut_signalement, boolean, text)
to authenticated;

-- Les fonctions internes déclenchées par des triggers ne sont pas appelables.
revoke all on function prive.creer_profil(), prive.synchroniser_telephone(), prive.journaliser_modification(),
  prive.journaliser(uuid, public.action_journal, jsonb), prive.maj_updated_at(),
  prive.avis_avant_insertion(), prive.verifier_commune()
from public, anon, authenticated;

-- Les tables et fonctions créées plus tard ne seront pas ouvertes automatiquement.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
-- Attention : PostgreSQL donne toujours EXECUTE à PUBLIC sur une nouvelle fonction.
-- Chaque nouvelle fonction doit donc faire son propre « revoke … from public, anon ».

