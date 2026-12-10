-- =============================================================================
-- Données de démonstration — projet « dev » uniquement, JAMAIS en production.
-- Personnes, numéros et situations fictifs. Le script peut être relancé : il
-- efface d'abord la démonstration précédente.
--
-- Comptes de démonstration (numéros invalides au Bénin, aucun SMS possible) :
--   +22900000000001  déclarante (public)
--   +22900000000002  déclarant (public)
--   +22900000000003  témoin (public)
--   +22900000000004  modératrice
--   +22900000000005  commissariat central de Porto-Novo
--   +22900000000006  admin
--   +22900000000007  compte banni (auteur d'un faux avis)
--   +22900000000008  commissariat de Calavi
-- =============================================================================

-- --- Nettoyage de la démonstration précédente ---------------------------------
delete from public.journal
 where acteur_id::text like 'de000000-0000-4000-8000-%'
    or avis_id::text like 'a0000000-0000-4000-8000-%';
delete from public.avis where id::text like 'a0000000-0000-4000-8000-%';
delete from public.signalements where auteur_id::text like 'de000000-0000-4000-8000-%';
delete from public.informations where auteur_id::text like 'de000000-0000-4000-8000-%';
delete from auth.users where id::text like 'de000000-0000-4000-8000-%';
delete from public.commissariats where id::text like 'c0000000-0000-4000-8000-%';

-- Références stables pour la démonstration : le compteur repart après le plus grand
-- code restant (un compteur PostgreSQL n'est pas remis à zéro par un « rollback »).
select setval('public.avis_code_seq',
  coalesce((select max(substring(code from 4)::int) from public.avis), 0) + 1, false);

-- --- Commissariats de démonstration --------------------------------------------
insert into public.commissariats (id, nom, commune_id)
select v.id::uuid, v.nom, c.id
from (values
  ('c0000000-0000-4000-8000-000000000001', 'Commissariat central de Cotonou', 'Cotonou'),
  ('c0000000-0000-4000-8000-000000000002', 'Commissariat d''Abomey-Calavi', 'Abomey-Calavi'),
  ('c0000000-0000-4000-8000-000000000003', 'Commissariat central de Porto-Novo', 'Porto-Novo'),
  ('c0000000-0000-4000-8000-000000000004', 'Commissariat central de Parakou', 'Parakou')
) as v(id, nom, commune)
join public.communes c on c.nom = v.commune;

-- --- Comptes (le profil est créé automatiquement par le déclencheur) ------------
insert into auth.users (
  instance_id, id, aud, role, phone, phone_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_sso_user, is_anonymous
)
select '00000000-0000-0000-0000-000000000000', ('de000000-0000-4000-8000-00000000000' || n)::uuid,
       'authenticated', 'authenticated', '2290000000000' || n, now(),
       '{"provider": "phone", "providers": ["phone"]}', '{}', now(), now(), false, false
from generate_series(1, 8) as n;

update public.profiles set role = 'moderateur' where id = 'de000000-0000-4000-8000-000000000004';
update public.profiles set role = 'commissariat', commissariat_id = 'c0000000-0000-4000-8000-000000000003'
 where id = 'de000000-0000-4000-8000-000000000005';
update public.profiles set role = 'admin' where id = 'de000000-0000-4000-8000-000000000006';
update public.profiles set role = 'commissariat', commissariat_id = 'c0000000-0000-4000-8000-000000000002'
 where id = 'de000000-0000-4000-8000-000000000008';

-- --- Avis ----------------------------------------------------------------------
insert into public.avis (
  id, nom_affiche, age, sexe, description, lieu_texte, departement, commune_id,
  disparu_le, statut, confiance, commissariat_id, retrouve_le, verifie_le, created_at, photo_path,
  photo_reduites, fictif
)
select v.id::uuid, v.nom, v.age, v.sexe::public.sexe, v.description, v.lieu, c.departement, c.id,
       now() - v.disparu, v.statut::public.statut_avis, v.confiance::public.niveau_confiance,
       v.commissariat::uuid,
       case when v.statut = 'retrouve' then now() - v.disparu + interval '2 days' end,
       case when v.confiance = 'verifie_police' then now() - v.disparu + interval '6 hours' end,
       now() - v.disparu + interval '3 hours',
       -- Portraits générés par IA (personnes qui n'existent pas), envoyés par « npm run db:seed-photo ».
       -- Même âge et même sexe que l'avis. Nafissatou reste sans photo (« Photo à ajouter »).
       'de000000-0000-4000-8000-000000000001/demo/' || v.photo || '.jpg',
       v.photo is not null,
       true -- tous les avis de démonstration sont des exemples fictifs
from (values
  ('a0000000-0000-4000-8000-000000000001', 'Mariam Soulé', 14, 'feminin',
   'Robe jaune à fleurs, sandales noires, cheveux tressés. Elle est partie acheter du pain et n''est pas rentrée.',
   'Marché Dantokpa, entrée principale', 'Cotonou', interval '2 days', 'recherche', 'proche', null, 'fictif-ado-fille-14ans'),
  ('a0000000-0000-4000-8000-000000000002', 'Rodrigue Houngbédji', 10, 'masculin',
   'Tee-shirt rouge, short bleu, sac d''école vert. Il parle fon et français.',
   'Carrefour de Godomey', 'Abomey-Calavi', interval '1 day', 'recherche', 'verifie_police',
   'c0000000-0000-4000-8000-000000000002', 'fictif-garcon-10ans'),
  ('a0000000-0000-4000-8000-000000000003', 'Grâce Akpovi', 24, 'feminin',
   'Pantalon noir, chemisier blanc, téléphone éteint depuis mardi soir.',
   'Quartier Ouando, près de la pharmacie', 'Porto-Novo', interval '5 days', 'recherche', 'verification_demandee',
   'c0000000-0000-4000-8000-000000000003', 'fictif-jeune-femme-24ans'),
  ('a0000000-0000-4000-8000-000000000004', 'Ismaël Bio Sika', 72, 'masculin',
   'Boubou blanc, bonnet gris, canne en bois. Il a des pertes de mémoire.',
   'Gare routière', 'Parakou', interval '3 days', 'recherche', 'proche', null, 'fictif-homme-72ans'),
  ('a0000000-0000-4000-8000-000000000005', 'Bernadette Zinsou', 30, 'feminin',
   'Pagne bleu et blanc, foulard rouge.',
   'Route de Bohicon à Abomey', 'Bohicon', interval '6 days', 'retrouve', 'proche', null, 'fictif-femme-30ans'),
  ('a0000000-0000-4000-8000-000000000006', 'Samuel Dossou', 16, 'masculin',
   'Maillot de football jaune, jean, baskets blanches.',
   'Plage de Ouidah, route des Esclaves', 'Ouidah', interval '20 hours', 'recherche', 'proche', null, 'fictif-ado-garcon-16ans'),
  ('a0000000-0000-4000-8000-000000000007', 'Aïcha Mama', 8, 'feminin',
   'Robe rose, boucles d''oreilles dorées. Elle répond à « Ayi ».',
   'Marché central', 'Djougou', interval '8 hours', 'recherche', 'proche', null, 'fictif-fille-8ans'),
  ('a0000000-0000-4000-8000-000000000008', 'Fiacre Gbaguidi', 35, 'masculin',
   'Chemise à carreaux, pantalon beige.',
   'Centre-ville, près de la préfecture', 'Lokossa', interval '5 days', 'retrouve', 'proche', null, 'fictif-homme-35ans'),
  ('a0000000-0000-4000-8000-000000000009', 'Faux avis de test', 30, 'masculin',
   'Avis publié pour demander de l''argent : retiré par la modération.',
   'Inconnu', 'Cotonou', interval '4 days', 'retire', 'proche', null, null),
  ('a0000000-0000-4000-8000-000000000010', 'Nafissatou Yarou', 12, 'feminin',
   'Hijab vert, robe longue grise, sac en tissu.',
   'Sortie de l''école primaire', 'Kandi', interval '30 hours', 'recherche', 'proche', null, null)
) as v(id, nom, age, sexe, description, lieu, commune, disparu, statut, confiance, commissariat, photo)
join public.communes c on c.nom = v.commune;

insert into public.avis_prive (avis_id, declarant_id, lien_declarant)
select v.avis::uuid, v.declarant::uuid, v.lien::public.lien_personne
from (values
  ('a0000000-0000-4000-8000-000000000001', 'de000000-0000-4000-8000-000000000001', 'parent'),
  ('a0000000-0000-4000-8000-000000000002', 'de000000-0000-4000-8000-000000000001', 'autre_famille'),
  ('a0000000-0000-4000-8000-000000000003', 'de000000-0000-4000-8000-000000000001', 'frere_soeur'),
  ('a0000000-0000-4000-8000-000000000004', 'de000000-0000-4000-8000-000000000002', 'enfant'),
  ('a0000000-0000-4000-8000-000000000005', 'de000000-0000-4000-8000-000000000002', 'conjoint'),
  ('a0000000-0000-4000-8000-000000000006', 'de000000-0000-4000-8000-000000000002', 'parent'),
  ('a0000000-0000-4000-8000-000000000007', 'de000000-0000-4000-8000-000000000002', 'voisin'),
  ('a0000000-0000-4000-8000-000000000008', 'de000000-0000-4000-8000-000000000001', 'ami'),
  ('a0000000-0000-4000-8000-000000000009', 'de000000-0000-4000-8000-000000000007', 'autre'),
  ('a0000000-0000-4000-8000-000000000010', 'de000000-0000-4000-8000-000000000002', 'parent')
) as v(avis, declarant, lien);

update public.profiles set banni = true, banni_le = now() - interval '3 days'
 where id = 'de000000-0000-4000-8000-000000000007';

-- --- Informations de témoins ---------------------------------------------------
insert into public.informations (avis_id, texte, lieu_texte, auteur_id, anonyme, lue_le, created_at, rappel_accepte) values
  ('a0000000-0000-4000-8000-000000000001', 'J''ai vu une jeune fille en robe jaune près des vendeuses de tissu vers 17 h.',
   'Dantokpa, côté tissus', 'de000000-0000-4000-8000-000000000003', true, now() - interval '20 hours', now() - interval '1 day', false),
  ('a0000000-0000-4000-8000-000000000001', 'Une fille qui lui ressemble a pris un zém vers Akpakpa ce matin.',
   'Pont de Cotonou', 'de000000-0000-4000-8000-000000000003', true, null, now() - interval '3 hours', false),
  ('a0000000-0000-4000-8000-000000000002', 'Un garçon avec un sac vert attendait seul à la station-service.',
   'Godomey, station-service', 'de000000-0000-4000-8000-000000000003', false, null, now() - interval '5 hours', true);

-- --- Signalements ----------------------------------------------------------------
insert into public.signalements (avis_id, motif, commentaire, auteur_id, statut, traite_par, traite_le, created_at) values
  ('a0000000-0000-4000-8000-000000000010', 'demande_argent',
   'Quelqu''un m''a appelé en disant avoir des nouvelles contre 20 000 F.', 'de000000-0000-4000-8000-000000000003',
   'nouveau', null, null, now() - interval '2 hours'),
  ('a0000000-0000-4000-8000-000000000009', 'faux_avis', 'Cette personne n''existe pas.',
   'de000000-0000-4000-8000-000000000003', 'avis_retire', 'de000000-0000-4000-8000-000000000004',
   now() - interval '3 days', now() - interval '4 days');

-- --- Journal -----------------------------------------------------------------------
insert into public.journal (avis_id, acteur_id, action, details, created_at)
select a.avis_id, a.declarant_id, 'publication', '{}', av.created_at
from public.avis_prive a join public.avis av on av.id = a.avis_id
where a.avis_id::text like 'a0000000-0000-4000-8000-%';

insert into public.journal (avis_id, acteur_id, action, details, created_at) values
  ('a0000000-0000-4000-8000-000000000002', 'de000000-0000-4000-8000-000000000001', 'demande_verification',
   '{"commissariat_id": "c0000000-0000-4000-8000-000000000002"}', now() - interval '20 hours'),
  ('a0000000-0000-4000-8000-000000000002', 'de000000-0000-4000-8000-000000000008', 'verification',
   '{"controles": {"identite_declarant": true, "photo_conforme": true, "famille_contactee": true}}', now() - interval '18 hours'),
  ('a0000000-0000-4000-8000-000000000003', 'de000000-0000-4000-8000-000000000001', 'demande_verification',
   '{"commissariat_id": "c0000000-0000-4000-8000-000000000003"}', now() - interval '4 days'),
  ('a0000000-0000-4000-8000-000000000005', 'de000000-0000-4000-8000-000000000002', 'retrouve', '{}', now() - interval '4 days'),
  ('a0000000-0000-4000-8000-000000000008', 'de000000-0000-4000-8000-000000000001', 'retrouve', '{}', now() - interval '8 days'),
  ('a0000000-0000-4000-8000-000000000009', 'de000000-0000-4000-8000-000000000004', 'retrait',
   '{"motif": "Faux avis, demande d''argent"}', now() - interval '3 days'),
  (null, 'de000000-0000-4000-8000-000000000004', 'bannissement',
   '{"profile_id": "de000000-0000-4000-8000-000000000007", "banni": true}', now() - interval '3 days');
