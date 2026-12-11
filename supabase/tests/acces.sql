-- =============================================================================
-- Tests des règles d'accès, rôle par rôle, sur les données de démonstration.
-- Chaque test s'exécute dans une sous-transaction annulée : aucun effet de bord.
-- Lancer avec : npm run db:test   (tout est annulé à la fin)
-- Résultat : une ligne par test, colonne « ok ».
-- =============================================================================

create temp table resultats (
  n       serial primary key,
  acteur  text,
  test    text,
  attendu text,
  obtenu  text,
  ok      boolean
);

create temp table acteurs (nom text primary key, id uuid);
insert into acteurs values
  ('declarante', 'de000000-0000-4000-8000-000000000001'),
  ('declarant2', 'de000000-0000-4000-8000-000000000002'),
  ('temoin',     'de000000-0000-4000-8000-000000000003'),
  ('moderatrice','de000000-0000-4000-8000-000000000004'),
  ('police_pn',  'de000000-0000-4000-8000-000000000005'),
  ('admin',      'de000000-0000-4000-8000-000000000006'),
  ('banni',      'de000000-0000-4000-8000-000000000007'),
  ('police_cal', 'de000000-0000-4000-8000-000000000008');

-- Fichier vocal d'un témoin, pour tester le stockage privé.
insert into storage.objects (bucket_id, name, owner_id)
values ('informations', 'de000000-0000-4000-8000-000000000003/a0000000-0000-4000-8000-000000000001/temoin.webm',
        'de000000-0000-4000-8000-000000000003');

-- Exécute p_sql sous l'identité p_acteur (null = visiteur anonyme), puis annule.
-- p_attendu : une valeur (pour un « select » d'une valeur), « lignes:N » ou « erreur:CODE ».
create function pg_temp.verifier(p_acteur text, p_test text, p_sql text, p_attendu text) returns void
language plpgsql as $f$
declare
  v_obtenu text;
  v_n bigint;
  v_role text := case when p_acteur is null then 'anon' else 'authenticated' end;
  v_uid uuid := (select id from acteurs where nom = p_acteur);
begin
  begin
    perform set_config('request.jwt.claims',
      json_build_object('sub', v_uid, 'role', v_role)::text, true);
    execute format('set local role %I', v_role);
    if p_attendu like 'lignes:%' or p_attendu like 'erreur:%' then
      execute p_sql;
      get diagnostics v_n = row_count;
      v_obtenu := 'lignes:' || v_n;
    else
      execute p_sql into v_obtenu;
    end if;
    raise exception using errcode = 'ZZ001', message = coalesce(v_obtenu, 'null');
  exception
    when sqlstate 'ZZ001' then v_obtenu := sqlerrm;
    when others then v_obtenu := 'erreur:' || sqlstate;
  end;
  insert into resultats (acteur, test, attendu, obtenu, ok)
  values (coalesce(p_acteur, 'anonyme'), p_test, p_attendu, v_obtenu, v_obtenu = p_attendu);
end;
$f$;

-- Raccourcis
create function pg_temp.a(n int) returns text language sql as
$$ select quote_literal('a0000000-0000-4000-8000-' || lpad(n::text, 12, '0')) $$;
create function pg_temp.u(nom text) returns text language sql as
$$ select quote_literal(id::text) from acteurs where acteurs.nom = u.nom $$;

do $$
declare
  demo constant text := $q$ id::text like 'a0000000-0000-4000-8000-%' $q$;
  publier constant text := $q$ select public.publier_avis('Test Personne', 20::smallint, 'feminin', 'Devant l''église',
    'littoral', (select id from public.communes where nom = 'Cotonou'), now() - interval '2 hours', 'parent',
    'Robe verte', null, null) $q$;
begin
  -- ---------------------------------------------------------------- Anonyme
  perform pg_temp.verifier(null, 'voit les avis recherchés et retrouvés', 'select count(*) from public.avis where' || demo, '9');
  perform pg_temp.verifier(null, 'ne voit pas un avis retiré', 'select count(*) from public.avis where id = ' || pg_temp.a(9), '0');
  perform pg_temp.verifier(null, 'lit les 77 communes', 'select count(*) from public.communes', '77');
  perform pg_temp.verifier(null, 'ne lit pas avis_prive', 'select count(*) from public.avis_prive', 'erreur:42501');
  perform pg_temp.verifier(null, 'ne lit pas les profils', 'select count(*) from public.profiles', 'erreur:42501');
  perform pg_temp.verifier(null, 'ne lit pas les informations', 'select count(*) from public.informations', 'erreur:42501');
  perform pg_temp.verifier(null, 'ne lit pas les signalements', 'select count(*) from public.signalements', 'erreur:42501');
  perform pg_temp.verifier(null, 'ne lit pas le journal', 'select count(*) from public.journal', 'erreur:42501');
  perform pg_temp.verifier(null, 'ne publie pas d''avis', publier, 'erreur:42501');
  perform pg_temp.verifier(null, 'ne modifie pas un avis',
    'update public.avis set nom_affiche = ''X'' where id = ' || pg_temp.a(1), 'erreur:42501');
  perform pg_temp.verifier(null, 'n''envoie pas d''information',
    'insert into public.informations (avis_id, texte) values (' || pg_temp.a(1) || ', ''x'')', 'erreur:42501');
  perform pg_temp.verifier(null, 'ne lit pas l''audio d''un témoin',
    'select count(*) from storage.objects where bucket_id = ''informations''', '0');

  -- ---------------------------------------------------------------- Témoin (public)
  perform pg_temp.verifier('temoin', 'lit seulement son profil', 'select count(*) from public.profiles', '1');
  perform pg_temp.verifier('temoin', 'ne voit pas le numéro d''une déclarante',
    'select count(*) from public.profiles where id = ' || pg_temp.u('declarante'), '0');
  perform pg_temp.verifier('temoin', 'ne voit aucun lien avis-déclarant', 'select count(*) from public.avis_prive', '0');
  perform pg_temp.verifier('temoin', 'lit ses propres informations', 'select count(*) from public.informations', '3');
  perform pg_temp.verifier('temoin', 'envoie une information',
    'insert into public.informations (avis_id, texte) values (' || pg_temp.a(1) || ', ''Vue au marché'')', 'lignes:1');
  perform pg_temp.verifier('temoin', 'pas d''information sur un avis retiré',
    'insert into public.informations (avis_id, texte) values (' || pg_temp.a(9) || ', ''x'')', 'erreur:42501');
  perform pg_temp.verifier('temoin', 'pas d''information sur un avis retrouvé',
    'insert into public.informations (avis_id, texte) values (' || pg_temp.a(5) || ', ''x'')', 'erreur:42501');
  perform pg_temp.verifier('temoin', 'ne peut pas usurper l''auteur',
    'insert into public.informations (avis_id, texte, auteur_id) values (' || pg_temp.a(1) || ', ''x'', ' || pg_temp.u('declarante') || ')', 'erreur:42501');
  perform pg_temp.verifier('temoin', 'information vide refusée',
    'insert into public.informations (avis_id, texte) values (' || pg_temp.a(1) || ', ''  '')', 'erreur:23514');
  perform pg_temp.verifier('temoin', 'signale un avis',
    'insert into public.signalements (avis_id, motif) values (' || pg_temp.a(1) || ', ''faux_avis'')', 'lignes:1');
  perform pg_temp.verifier('temoin', 'lit ses signalements seulement', 'select count(*) from public.signalements', '2');
  perform pg_temp.verifier('temoin', 'ne modifie pas l''avis d''un autre',
    'update public.avis set nom_affiche = ''X'' where id = ' || pg_temp.a(1), 'erreur:42501');
  perform pg_temp.verifier('temoin', 'ne change pas le statut',
    'update public.avis set statut = ''retire'' where id = ' || pg_temp.a(1), 'erreur:42501');
  perform pg_temp.verifier('temoin', 'ne marque pas « retrouvé » l''avis d''un autre',
    'select public.marquer_retrouve(' || pg_temp.a(1) || ')', 'erreur:42501');
  perform pg_temp.verifier('temoin', 'ne retire pas d''avis',
    'select public.retirer_avis(' || pg_temp.a(1) || ', ''x'')', 'erreur:42501');
  perform pg_temp.verifier('temoin', 'n''écrit pas dans le journal',
    'insert into public.journal (action) values (''publication'')', 'erreur:42501');
  perform pg_temp.verifier('temoin', 'publie un avis', publier, 'lignes:1');
  perform pg_temp.verifier('temoin', 'envoie une photo dans son dossier',
    'insert into storage.objects (bucket_id, name) values (''avis'', ' || pg_temp.u('temoin') || ' || ''/brouillon/photo.jpg'')', 'lignes:1');
  perform pg_temp.verifier('temoin', 'pas d''envoi dans le dossier d''un autre',
    'insert into storage.objects (bucket_id, name) values (''avis'', ' || pg_temp.u('declarante') || ' || ''/brouillon/photo.jpg'')', 'erreur:42501');
  perform pg_temp.verifier('temoin', 'réécoute son message vocal',
    'select count(*) from storage.objects where bucket_id = ''informations''', '1');

  -- ---------------------------------------------------------------- Déclarante
  perform pg_temp.verifier('declarante', 'voit ses 4 liens avis-déclarant', 'select count(*) from public.avis_prive', '4');
  perform pg_temp.verifier('declarante', 'ne modifie pas son avis directement (fonctions seulement)',
    'update public.avis set description = ''Robe jaune, sandales noires'' where id = ' || pg_temp.a(1), 'erreur:42501');
  perform pg_temp.verifier('declarante', 'ne change pas le chemin de la photo de son avis',
    'update public.avis set photo_path = ''de000000-0000-4000-8000-000000000002/x/photo.jpg'' where id = ' || pg_temp.a(1), 'erreur:42501');
  perform pg_temp.verifier('declarante', 'ne modifie pas l''avis d''un autre',
    'update public.avis set description = ''x'' where id = ' || pg_temp.a(6), 'erreur:42501');
  perform pg_temp.verifier('declarante', 'ne retire pas son avis par une modification',
    'update public.avis set statut = ''retire'' where id = ' || pg_temp.a(1), 'erreur:42501');
  perform pg_temp.verifier('declarante', 'ne se donne pas le badge police',
    'update public.avis set confiance = ''verifie_police'' where id = ' || pg_temp.a(1), 'erreur:42501');
  perform pg_temp.verifier('declarante', 'lit les informations de son avis',
    'select count(*) from public.informations where avis_id = ' || pg_temp.a(1), '2');
  perform pg_temp.verifier('declarante', 'ne lit pas celles des autres',
    'select count(*) from public.informations where avis_id = ' || pg_temp.a(6), '0');
  perform pg_temp.verifier('declarante', 'marque les informations comme lues',
    'update public.informations set lue_le = now() where avis_id = ' || pg_temp.a(1), 'lignes:2');
  perform pg_temp.verifier('declarante', 'ne modifie pas le texte d''un témoin',
    'update public.informations set texte = ''x'' where avis_id = ' || pg_temp.a(1), 'erreur:42501');
  perform pg_temp.verifier('declarante', 'écoute le message vocal reçu',
    'select count(*) from storage.objects where bucket_id = ''informations''', '1');
  perform pg_temp.verifier('declarante', 'marque son avis « retrouvé »',
    'select public.marquer_retrouve(' || pg_temp.a(1) || ')', 'lignes:1');
  perform pg_temp.verifier('declarante', 'pas l''avis d''un autre',
    'select public.marquer_retrouve(' || pg_temp.a(6) || ')', 'erreur:42501');
  perform pg_temp.verifier('declarante', 'demande la vérification police',
    'select public.demander_verification(' || pg_temp.a(1) || ', ''c0000000-0000-4000-8000-000000000001'')', 'lignes:1');
  perform pg_temp.verifier('declarante', 'ne valide pas elle-même',
    'select public.valider_verification(' || pg_temp.a(3) || ')', 'erreur:42501');
  perform pg_temp.verifier('declarante', 'ne lit pas le journal (équipe seulement)',
    'select count(*) from public.journal where avis_id = ' || pg_temp.a(2), '0');
  perform pg_temp.verifier('declarante', 'ne lit pas le journal des autres',
    'select count(*) from public.journal where avis_id = ' || pg_temp.a(6), '0');
  perform pg_temp.verifier('declarante', 'ne lit pas les signalements', 'select count(*) from public.signalements', '0');

  perform pg_temp.verifier('declarant2', 'n''écoute pas l''audio d''un autre avis',
    'select count(*) from storage.objects where bucket_id = ''informations''', '0');

  -- ---------------------------------------------------------------- Commissariats
  perform pg_temp.verifier('police_pn', 'voit la demande qui le concerne',
    'select count(*) from public.avis where id = ' || pg_temp.a(3), '1');
  perform pg_temp.verifier('police_pn', 'ne voit pas un avis retiré',
    'select count(*) from public.avis where id = ' || pg_temp.a(9), '0');
  perform pg_temp.verifier('police_pn', 'valide la vérification demandée',
    'select public.valider_verification(' || pg_temp.a(3) || ', ''{"identite_declarant": true}'')', 'lignes:1');
  perform pg_temp.verifier('police_pn', 'refuse la vérification demandée',
    'select public.refuser_verification(' || pg_temp.a(3) || ', ''Famille injoignable'')', 'lignes:1');
  perform pg_temp.verifier('police_pn', 'ne valide pas un avis non demandé',
    'select public.valider_verification(' || pg_temp.a(1) || ')', 'erreur:P0002');
  perform pg_temp.verifier('police_cal', 'ne valide pas la demande d''un autre commissariat',
    'select public.valider_verification(' || pg_temp.a(3) || ')', 'erreur:P0002');
  perform pg_temp.verifier('police_pn', 'ne lit pas les informations des témoins',
    'select count(*) from public.informations', '0');
  perform pg_temp.verifier('police_pn', 'ne retire pas d''avis',
    'select public.retirer_avis(' || pg_temp.a(3) || ', ''x'')', 'erreur:42501');

  -- ---------------------------------------------------------------- Modératrice
  perform pg_temp.verifier('moderatrice', 'voit tous les avis, même retirés',
    'select count(*) from public.avis where' || demo, '10');
  perform pg_temp.verifier('moderatrice', 'voit tous les profils de démonstration',
    'select count(*) from public.profiles where id::text like ''de000000-%''', '8');
  perform pg_temp.verifier('moderatrice', 'retire un avis',
    'select public.retirer_avis(' || pg_temp.a(1) || ', ''Test'')', 'lignes:1');
  perform pg_temp.verifier('moderatrice', 'remet en ligne un avis retiré',
    'select public.remettre_en_ligne(' || pg_temp.a(9) || ')', 'lignes:1');
  perform pg_temp.verifier('moderatrice', 'traite un signalement (retrait et bannissement)',
    'select public.traiter_signalement((select id from public.signalements where statut = ''nouveau'' and avis_id = '
      || pg_temp.a(10) || '), ''avis_retire'', true, ''Demande d''''argent'')', 'lignes:1');
  perform pg_temp.verifier('moderatrice', 'bannit une personne du public',
    'select public.bannir(' || pg_temp.u('temoin') || ')', 'lignes:1');
  perform pg_temp.verifier('moderatrice', 'ne bannit pas l''admin',
    'select public.bannir(' || pg_temp.u('admin') || ')', 'erreur:42501');
  perform pg_temp.verifier('moderatrice', 'ne change pas son propre rôle',
    'update public.profiles set role = ''admin'' where id = ' || pg_temp.u('moderatrice'), 'erreur:42501');
  perform pg_temp.verifier('admin', 'bannit une modératrice',
    'select public.bannir(' || pg_temp.u('moderatrice') || ')', 'lignes:1');

  -- ---------------------------------------------------------------- Ajouts étape 3
  perform pg_temp.verifier(null, 'lit la vue d''affichage (sans avis retiré)',
    'select count(*) from public.avis_affichage where' || demo, '9');
  perform pg_temp.verifier(null, 'la vue ne montre pas un avis retiré',
    'select count(*) from public.avis_affichage where id = ' || pg_temp.a(9), '0');
  perform pg_temp.verifier(null, 'recherche sans accents (soule → Soulé)',
    'select count(*) from public.avis_affichage where recherche like ''%soule%''', '1');
  perform pg_temp.verifier(null, 'lit seulement les paramètres publics (numéros d''urgence)',
    'select count(*) from public.parametres', '2');
  perform pg_temp.verifier(null, 'lit le numéro de la police',
    'select valeur #>> ''{}'' from public.parametres where cle = ''numero_police''', '117');
  perform pg_temp.verifier(null, 'ne modifie pas les paramètres',
    'update public.parametres set valeur = ''"999"'' where cle = ''numero_police''', 'erreur:42501');
  perform pg_temp.verifier(null, 'ne lit pas la file des fichiers', 'select count(*) from public.taches_fichiers', 'erreur:42501');
  perform pg_temp.verifier('moderatrice', 'lit tous les paramètres', 'select count(*) from public.parametres', '7');
  perform pg_temp.verifier('moderatrice', 'ne lit pas la file des fichiers (tâche serveur seulement)',
    'select count(*) from public.taches_fichiers', 'erreur:42501');
  perform pg_temp.verifier('temoin', 'un nouvel avis est « signalé par un proche »',
    'select (' || substr(publier, 2) || ').confiance::text', 'proche');
  perform pg_temp.verifier('declarante', 'obtient le numéro d''un témoin qui accepte d''être rappelé',
    'select public.telephone_temoin((select id from public.informations where avis_id = ' || pg_temp.a(2) || '))',
    '+22900000000003');
  perform pg_temp.verifier('declarante', 'pas le numéro d''un témoin qui n''a pas accepté',
    'select public.telephone_temoin((select id from public.informations where avis_id = ' || pg_temp.a(1)
      || ' order by created_at limit 1))', 'erreur:42501');
  perform pg_temp.verifier('declarant2', 'pas le numéro d''un témoin d''un autre avis',
    'select public.telephone_temoin((select id from public.informations where avis_id = ' || pg_temp.a(2) || '))',
    'erreur:42501');
  perform pg_temp.verifier('temoin', 'envoie une information en acceptant d''être rappelé',
    'insert into public.informations (avis_id, texte, rappel_accepte) values (' || pg_temp.a(1) || ', ''x'', true)', 'lignes:1');

  -- ---------------------------------------------------------------- Compte banni
  perform pg_temp.verifier('banni', 'ne publie pas', publier, 'erreur:42501');
  perform pg_temp.verifier('banni', 'n''envoie pas d''information',
    'insert into public.informations (avis_id, texte) values (' || pg_temp.a(1) || ', ''x'')', 'erreur:42501');
  perform pg_temp.verifier('banni', 'n''envoie pas de fichier',
    'insert into storage.objects (bucket_id, name) values (''avis'', ' || pg_temp.u('banni') || ' || ''/x/photo.jpg'')', 'erreur:42501');
  perform pg_temp.verifier('banni', 'ne modifie pas son ancien avis',
    'update public.avis set description = ''x'' where id = ' || pg_temp.a(9), 'erreur:42501');
end;
$$;

-- Retrait d'un avis avec photo : une tâche d'archivage est planifiée ;
-- « retrouvé » planifie le retrait de la photo après le délai.
do $$
begin
  perform set_config('request.jwt.claims', '', true);
  update public.avis set photo_path = 'de000000-0000-4000-8000-000000000001/a1/photo.jpg'
   where id in ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000006');
  perform set_config('request.jwt.claims', '{"sub": "de000000-0000-4000-8000-000000000004", "role": "authenticated"}', true);
  set local role authenticated;
  perform public.retirer_avis('a0000000-0000-4000-8000-000000000001', 'Test');
  perform public.marquer_retrouve('a0000000-0000-4000-8000-000000000006');
  reset role;
  insert into resultats (acteur, test, attendu, obtenu, ok)
  select 'moderatrice', 'le retrait planifie l''archivage des fichiers', '1', count(*)::text, count(*) = 1
  from public.taches_fichiers where avis_id = 'a0000000-0000-4000-8000-000000000001' and tache = 'archiver';
  insert into resultats (acteur, test, attendu, obtenu, ok)
  select 'moderatrice', '« retrouvé » planifie le retrait de la photo dans 7 jours', '7',
         coalesce(round(extract(epoch from (a_faire_le - now())) / 86400)::text, 'aucune'),
         round(extract(epoch from (a_faire_le - now())) / 86400) = 7
  from public.taches_fichiers where avis_id = 'a0000000-0000-4000-8000-000000000006' and tache = 'retirer_photo_retrouve';
end;
$$;

-- Limite d'avis par numéro et par jour (jour du Bénin).
do $$
declare
  publier constant text := $q$ select public.publier_avis('Test Personne', 20::smallint, 'feminin', 'Devant l''église',
    'littoral', (select id from public.communes where nom = 'Cotonou'), now() - interval '2 hours', 'parent',
    'Robe verte', null, null) $q$;
begin
  update public.avis_prive set declarant_id = (select id from acteurs where nom = 'temoin'), created_at = now()
   where avis_id = 'a0000000-0000-4000-8000-000000000001';
  update public.parametres set valeur = '1' where cle = 'limite_avis_par_jour';
  perform pg_temp.verifier('temoin', 'limite atteinte : avis refusé', publier, 'erreur:53400');
  update public.parametres set valeur = '2' where cle = 'limite_avis_par_jour';
  perform pg_temp.verifier('temoin', 'sous la limite : avis publié', publier, 'lignes:1');
  update public.avis_prive set created_at = now() - interval '1 day' where avis_id = 'a0000000-0000-4000-8000-000000000001';
  update public.parametres set valeur = '1' where cle = 'limite_avis_par_jour';
  perform pg_temp.verifier('temoin', 'les avis de la veille ne comptent pas', publier, 'lignes:1');
  perform pg_temp.verifier('temoin', 'photo absente du stockage refusée',
    replace(publier, 'null, null)', 'null, ' || quote_literal((select id from acteurs where nom = 'temoin') || '/b/photo.jpg') || ')'),
    'erreur:P0002');
  perform pg_temp.verifier('temoin', 'ne lit pas la limite (paramètre interne)',
    'select count(*) from public.parametres where cle = ''limite_avis_par_jour''', '0');

  -- Versions réduites de la photo : notées seulement si les deux WebP ont été envoyés.
  insert into storage.objects (bucket_id, name, owner_id)
  select 'avis', (select id from acteurs where nom = 'temoin') || f, (select id from acteurs where nom = 'temoin')::text
    from unnest(array['/b/photo.jpg', '/b/photo-480.webp']) f;
  perform pg_temp.verifier('temoin', 'photo sans les deux versions réduites : photo_reduites faux',
    replace(replace(publier, 'select public.publier_avis', 'select (public.publier_avis'),
      'null, null)', 'null, ' || quote_literal((select id from acteurs where nom = 'temoin') || '/b/photo.jpg') || ')).photo_reduites::text'),
    'false');
  insert into storage.objects (bucket_id, name, owner_id)
  values ('avis', (select id from acteurs where nom = 'temoin') || '/b/photo-240.webp', (select id from acteurs where nom = 'temoin')::text);
  perform pg_temp.verifier('temoin', 'photo avec ses versions réduites : photo_reduites vrai',
    replace(replace(publier, 'select public.publier_avis', 'select (public.publier_avis'),
      'null, null)', 'null, ' || quote_literal((select id from acteurs where nom = 'temoin') || '/b/photo.jpg') || ')).photo_reduites::text'),
    'true');
end;
$$;

-- Avis fictifs : visibles comme tels, et personne ne peut changer la mention.
do $$
begin
  perform pg_temp.verifier(null, 'anonyme : voit la mention « fictif » d''un avis de démonstration',
    'select fictif::text from public.avis_affichage where id = ''a0000000-0000-4000-8000-000000000004''', 'true');
  perform pg_temp.verifier('declarante', 'déclarante : ne peut pas retirer la mention « fictif »',
    'update public.avis set fictif = false where id = ''a0000000-0000-4000-8000-000000000001''', 'erreur:42501');
  perform pg_temp.verifier('declarante', 'déclarante : ne lit pas relance_photo_le d''un autre avis',
    'select count(*) from public.avis_prive where declarant_id <> auth.uid()', '0');
end;
$$;

-- Étape 7 : limites du jour pour les témoins et les signalements, un signalement
-- par personne et par avis, ajout d'une photo après publication.
do $$
declare
  info constant text := 'insert into public.informations (avis_id, texte) values (' || pg_temp.a(4) || ', ''Vu au marché'')';
  signal constant text := 'insert into public.signalements (avis_id, motif) values (' || pg_temp.a(4) || ', ''autre'')';
  photo text := (select id from acteurs where nom = 'declarant2') || '/a0000000-0000-4000-8000-000000000010/photo.jpg';
begin
  update public.parametres set valeur = '0' where cle = 'limite_informations_par_jour';
  perform pg_temp.verifier('temoin', 'information au-delà de la limite du jour refusée', info, 'erreur:53400');
  update public.parametres set valeur = '10' where cle = 'limite_informations_par_jour';
  perform pg_temp.verifier('temoin', 'information sous la limite acceptée', info, 'lignes:1');

  update public.parametres set valeur = '0' where cle = 'limite_signalements_par_jour';
  perform pg_temp.verifier('temoin', 'signalement au-delà de la limite du jour refusé', signal, 'erreur:53400');
  update public.parametres set valeur = '5' where cle = 'limite_signalements_par_jour';
  perform pg_temp.verifier('temoin', 'signalement sous la limite accepté', signal, 'lignes:1');
  insert into public.signalements (avis_id, motif, auteur_id)
  values ('a0000000-0000-4000-8000-000000000004', 'autre', (select id from acteurs where nom = 'temoin'));
  perform pg_temp.verifier('temoin', 'le même avis ne se signale qu''une fois', signal, 'erreur:23505');

  insert into storage.objects (bucket_id, name, owner_id)
  values ('avis', photo, (select id from acteurs where nom = 'declarant2')::text);
  perform pg_temp.verifier('declarante', 'ajouter_photo : refusé à qui n''a pas publié l''avis',
    format('select public.ajouter_photo(%s, %L)', pg_temp.a(10), photo), 'erreur:42501');
  perform pg_temp.verifier('declarant2', 'ajouter_photo : fichier absent refusé',
    format('select public.ajouter_photo(%s, %L)', pg_temp.a(10), replace(photo, 'photo.jpg', 'autre.jpg')), 'erreur:P0002');
  perform pg_temp.verifier('declarant2', 'ajouter_photo : photo ajoutée à un avis sans photo',
    format('select public.ajouter_photo(%s, %L)', pg_temp.a(10), photo), 'lignes:1');
  perform pg_temp.verifier('declarant2', 'ajouter_photo : refusé si l''avis a déjà une photo',
    format('select public.ajouter_photo(%s, %L)', pg_temp.a(4), photo), 'erreur:P0002');
end;
$$;

-- Étape 8 : décision groupée de la modération, numéro du déclarant pour le
-- contrôle police, tâche des fichiers réservée au serveur.
do $$
declare
  verif constant text := quote_literal((select id::text from public.avis
    where confiance = 'verification_demandee' and commissariat_id = 'c0000000-0000-4000-8000-000000000003' limit 1));
  tel constant text := 'select public.telephone_declarant(' || verif || ')';
  traiter constant text := 'select public.traiter_signalements_avis(' || pg_temp.a(4) || ', ';
begin
  perform pg_temp.verifier(null, 'numéro du déclarant : refusé à un visiteur', tel, 'erreur:42501');
  perform pg_temp.verifier('temoin', 'numéro du déclarant : refusé au public', tel, 'erreur:42501');
  perform pg_temp.verifier('police_cal', 'numéro du déclarant : refusé à un autre commissariat', tel, 'erreur:42501');
  perform pg_temp.verifier('police_pn', 'numéro du déclarant : donné au commissariat sollicité', tel, 'lignes:1');
  perform pg_temp.verifier('moderatrice', 'numéro du déclarant : donné à la modération', tel, 'lignes:1');

  perform pg_temp.verifier('temoin', 'décision groupée : refusée au public',
    traiter || '''garde_en_ligne'')', 'erreur:42501');
  perform pg_temp.verifier('police_pn', 'décision groupée : refusée à un commissariat',
    traiter || '''garde_en_ligne'')', 'erreur:42501');
  perform pg_temp.verifier('moderatrice', 'décision groupée : retrait sans motif refusé',
    traiter || '''avis_retire'')', 'erreur:22023');
  perform pg_temp.verifier('moderatrice', 'décision groupée : retrait avec motif',
    traiter || '''avis_retire'', false, ''Faux avis'')', 'lignes:1');
  perform pg_temp.verifier('moderatrice', 'décision groupée : avis sans signalement en attente',
    'select public.traiter_signalements_avis(' || pg_temp.a(2) || ', ''garde_en_ligne'')', 'erreur:P0002');
  perform pg_temp.verifier('moderatrice', 'tâche des fichiers : non appelable par l''équipe',
    'select prive.lancer_taches_fichiers()', 'erreur:42501');
end;
$$;

-- Étape 9 : connexion par e-mail. Le numéro de contact est obligatoire pour publier
-- sans numéro confirmé, et les numéros ne se lisent que par les fonctions journalisées.
insert into auth.users (id, email, aud, role)
values ('de000000-0000-4000-8000-0000000000e1', 'Famille.Test@Exemple.bj', 'authenticated', 'authenticated');
insert into acteurs values ('par_email', 'de000000-0000-4000-8000-0000000000e1');

do $$
declare
  publier constant text := $q$ select public.publier_avis('Test Personne', 20::smallint, 'feminin', 'Devant l''église',
    'littoral', (select id from public.communes where nom = 'Cotonou'), now() - interval '2 hours', 'parent',
    'Robe verte', null, null $q$;
begin
  insert into resultats (acteur, test, attendu, obtenu, ok)
  select 'postgres', 'profil créé avec l''e-mail en minuscules', 'famille.test@exemple.bj', email,
         email = 'famille.test@exemple.bj'
    from public.profiles where id = 'de000000-0000-4000-8000-0000000000e1';
  perform pg_temp.verifier('moderatrice', 'la modération ne lit pas l''e-mail des profils',
    'select email from public.profiles limit 1', 'erreur:42501');
  perform pg_temp.verifier('moderatrice', 'la modération ne lit pas le téléphone des profils',
    'select telephone from public.profiles limit 1', 'erreur:42501');
  perform pg_temp.verifier('par_email', 'lit son rôle',
    'select role::text from public.profiles where id = auth.uid()', 'public');
  perform pg_temp.verifier('par_email', 'connexion par e-mail : publier sans numéro de contact est refusé',
    publier || ')', 'erreur:23514');
  perform pg_temp.verifier('par_email', 'connexion par e-mail : numéro de contact mal écrit refusé',
    publier || ', ''97123456'')', 'erreur:23514');
  perform pg_temp.verifier('par_email', 'connexion par e-mail : publier avec un numéro de contact',
    publier || ', ''+2290197123456'')', 'lignes:1');
  perform pg_temp.verifier('declarante', 'le numéro de contact ne se lit pas directement',
    'select telephone_contact from public.avis_prive limit 1', 'erreur:42501');
  perform pg_temp.verifier('moderatrice', 'même la modération ne lit pas le numéro de contact directement',
    'select telephone_contact from public.avis_prive limit 1', 'erreur:42501');
  perform pg_temp.verifier('declarante', 'le numéro de rappel du témoin ne se lit pas directement',
    'select telephone_rappel from public.informations limit 1', 'erreur:42501');
  perform pg_temp.verifier('temoin', 'numéro de rappel sans accord de rappel refusé',
    'insert into public.informations (avis_id, texte, telephone_rappel) values (' || pg_temp.a(4) || ', ''Vu'', ''+2290197123456'')',
    'erreur:23514');
  perform pg_temp.verifier('temoin', 'numéro de rappel avec accord accepté',
    'insert into public.informations (avis_id, texte, rappel_accepte, telephone_rappel) values (' || pg_temp.a(4) || ', ''Vu'', true, ''+2290197123456'')',
    'lignes:1');
end;
$$;

-- Durcissement après l'audit : fichiers déjà publiés, limite de fichiers par jour,
-- message signalé par la famille, adresses jetables, purge des orphelins.
do $$
declare
  photo constant text := (select id from acteurs where nom = 'declarant2') || '/a0000000-0000-4000-8000-000000000010/photo.jpg';
  info constant text := quote_literal((select id::text from public.informations
    where avis_id = 'a0000000-0000-4000-8000-000000000002' order by created_at limit 1));
begin
  insert into storage.objects (bucket_id, name, owner_id)
  values ('avis', replace(photo, 'photo.jpg', 'brouillon.jpg'), (select id from acteurs where nom = 'declarant2')::text);
  perform set_config('request.jwt.claims', '{"sub": "de000000-0000-4000-8000-000000000002", "role": "authenticated"}', true);
  perform public.ajouter_photo('a0000000-0000-4000-8000-000000000010', photo);
  perform set_config('request.jwt.claims', '', true);

  perform pg_temp.verifier('declarant2', 'ne remplace pas une photo déjà publiée',
    format('update storage.objects set metadata = ''{}'' where bucket_id = ''avis'' and name = %L', photo), 'lignes:0');
  perform pg_temp.verifier('declarant2', 'remplace un fichier non publié (nouvel essai d''envoi)',
    format('update storage.objects set metadata = ''{}'' where bucket_id = ''avis'' and name = %L', replace(photo, 'photo.jpg', 'brouillon.jpg')), 'lignes:1');
  perform pg_temp.verifier('banni', 'ne remplace pas ses fichiers',
    'update storage.objects set metadata = ''{}'' where bucket_id = ''avis''', 'lignes:0');

  update public.parametres set valeur = '0' where cle = 'limite_fichiers_par_jour';
  perform pg_temp.verifier('temoin', 'fichier au-delà de la limite du jour refusé',
    'insert into storage.objects (bucket_id, name) values (''avis'', ' || pg_temp.u('temoin') || ' || ''/z/photo.jpg'')', 'erreur:42501');
  update public.parametres set valeur = '30' where cle = 'limite_fichiers_par_jour';

  perform pg_temp.verifier('declarante', 'signale un message reçu sur son avis',
    'select public.signaler_information(' || info || ', ''demande_argent'', ''Demande de l''''argent'')', 'lignes:1');
  perform pg_temp.verifier('declarant2', 'ne signale pas le message d''un autre avis',
    'select public.signaler_information(' || info || ', ''demande_argent'')', 'erreur:42501');
  perform set_config('request.jwt.claims', '{"sub": "de000000-0000-4000-8000-000000000001", "role": "authenticated"}', true);
  perform public.signaler_information(trim(both '''' from info)::uuid, 'demande_argent', null);
  perform set_config('request.jwt.claims', '', true);
  perform pg_temp.verifier('declarante', 'voit son signalement de message',
    'select count(*) from public.signalements where information_id is not null', '1');
  perform pg_temp.verifier('temoin', 'message signalé : décision refusée au public',
    'select public.traiter_signalement_information((select id from public.signalements where information_id is not null), ''garde_en_ligne'')', 'erreur:42501');
  perform pg_temp.verifier('moderatrice', 'message signalé : classé et auteur banni',
    'select public.traiter_signalement_information((select id from public.signalements where information_id is not null), ''transmis_inf'', true, ''Arnaque'')', 'lignes:1');
  perform pg_temp.verifier('moderatrice', 'la décision par avis ignore les messages signalés',
    'select public.traiter_signalements_avis(' || pg_temp.a(2) || ', ''garde_en_ligne'')', 'erreur:P0002');

  perform pg_temp.verifier('temoin', 'liste des fichiers orphelins réservée au serveur',
    'select count(*) from public.fichiers_avis_orphelins()', 'erreur:42501');
  insert into resultats (acteur, test, attendu, obtenu, ok)
  select 'auth', 'adresse jetable refusée à l''inscription', 'refusée',
         case when r ? 'error' then 'refusée' else 'acceptée' end, r ? 'error'
    from (select public.hook_avant_creation_compte('{"user": {"email": "x@Yopmail.com"}}') r) h;
  insert into resultats (acteur, test, attendu, obtenu, ok)
  select 'auth', 'adresse ordinaire acceptée', '{}', r::text, r = '{}'::jsonb
    from (select public.hook_avant_creation_compte('{"user": {"email": "famille@gmail.com"}}') r) h;
end;
$$;

-- Un numéro d'urgence invalide est refusé par la base.
do $$
declare v text;
begin
  begin
    update public.parametres set valeur = '"11 7a"' where cle = 'numero_police';
    v := 'accepté';
  exception when check_violation then v := 'refusé';
  end;
  insert into resultats (acteur, test, attendu, obtenu, ok)
  values ('postgres', 'un numéro d''urgence invalide est refusé', 'refusé', v, v = 'refusé');
end;
$$;

select count(*) filter (where ok) as reussis, count(*) as total,
       coalesce(jsonb_agg(jsonb_build_object('n', n, 'acteur', acteur, 'test', test, 'attendu', attendu, 'obtenu', obtenu))
                filter (where not ok), '[]') as echecs
from resultats;
