-- Comptes d'équipe de démonstration (projet « dev » seulement).
-- Les comptes sont créés à la première connexion avec les numéros de test de
-- supabase/config.jsonc ; ce script leur donne ensuite leur rôle.
--   01 00 00 00 04 : modérateur
--   01 00 00 00 05 : commissariat central de Parakou (fictif)
update public.profiles set role = 'moderateur', commissariat_id = null
 where telephone = '+2290100000004';
update public.profiles set role = 'commissariat', commissariat_id = 'c0000000-0000-4000-8000-000000000004'
 where telephone = '+2290100000005';
select telephone, role, commissariat_id from public.profiles where telephone in ('+2290100000004', '+2290100000005');
