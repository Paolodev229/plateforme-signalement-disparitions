-- =============================================================================
-- Stockage des fichiers
-- - « avis » (public) : photos et messages vocaux des avis, affichés sur la
--   fiche et dans l'aperçu WhatsApp. Lecture publique par URL.
-- - « informations » (privé) : messages vocaux des témoins, lus seulement par
--   l'auteur, la famille et l'équipe de modération.
-- Chemin imposé : <id utilisateur>/<id avis ou brouillon>/<fichier>
-- Les fichiers sont compressés dans le navigateur avant l'envoi : les limites
-- ci-dessous sont des garde-fous, pas des tailles visées.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avis', 'avis', true, 3145728,
   array['image/jpeg', 'image/webp', 'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac']),
  ('informations', 'informations', false, 3145728,
   array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Peut-on lire un message vocal de témoin ? (auteur, famille de l'avis, équipe)
create function prive.peut_lire_information(p_chemin text) returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_dossiers text[] := storage.foldername(p_chemin);
begin
  if auth.uid() is null then
    return false;
  end if;
  if v_dossiers[1] = auth.uid()::text or prive.est_equipe() then
    return true;
  end if;
  if v_dossiers[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return prive.est_declarant(v_dossiers[2]::uuid);
  end if;
  return false;
end;
$$;
revoke all on function prive.peut_lire_information(text) from public, anon;
grant execute on function prive.peut_lire_information(text) to authenticated;

-- Envoi : uniquement dans son propre dossier, avec un numéro confirmé et non banni.
create policy "avis : envoyer dans son dossier" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avis'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select prive.est_actif())
  );
create policy "avis : voir ses fichiers" on storage.objects for select to authenticated
  using (bucket_id = 'avis' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avis : remplacer ses fichiers" on storage.objects for update to authenticated
  using (bucket_id = 'avis' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avis' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avis : supprimer ses fichiers" on storage.objects for delete to authenticated
  using (bucket_id = 'avis' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "informations : envoyer dans son dossier" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'informations'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select prive.est_actif())
  );
create policy "informations : lecture autorisée" on storage.objects for select to authenticated
  using (bucket_id = 'informations' and prive.peut_lire_information(name));
create policy "informations : supprimer ses fichiers" on storage.objects for delete to authenticated
  using (bucket_id = 'informations' and (storage.foldername(name))[1] = (select auth.uid())::text);
