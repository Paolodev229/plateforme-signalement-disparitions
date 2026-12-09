-- =============================================================================
-- Ajustements après le contrôle de Supabase (« advisors ») :
-- - une seule règle de lecture des avis par rôle (plus rapide que quatre) ;
-- - index sur les clés étrangères restantes.
-- Les fonctions d'action « security definer » appelables par les personnes
-- connectées sont voulues : chacune vérifie elle-même le rôle de l'appelant.
-- =============================================================================

drop policy "lecture publique des avis" on public.avis;
drop policy "le déclarant lit ses avis" on public.avis;
drop policy "l'équipe lit tous les avis" on public.avis;
drop policy "le commissariat lit les avis qui le sollicitent" on public.avis;

create policy "lecture publique des avis" on public.avis for select to anon
  using (statut in ('recherche', 'retrouve'));

create policy "lecture des avis (connecté)" on public.avis for select to authenticated
  using (
    statut in ('recherche', 'retrouve')
    or (select prive.est_equipe())
    or (commissariat_id is not null and commissariat_id = (select prive.mon_commissariat()))
    or prive.est_declarant(id)
  );

create index avis_departement_idx on public.avis (departement);
create index profiles_commissariat_idx on public.profiles (commissariat_id) where commissariat_id is not null;
create index signalements_traite_par_idx on public.signalements (traite_par) where traite_par is not null;
create index abonnements_zone_commune_idx on public.abonnements_zone (commune_id);
