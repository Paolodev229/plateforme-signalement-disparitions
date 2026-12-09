-- =============================================================================
-- Envoi des SMS : point d'entrée unique (« Send SMS hook » de Supabase Auth).
-- Supabase Auth appelle cette fonction au lieu d'un fournisseur intégré : le jour
-- où l'on branche Twilio ou un agrégateur local, seul ce point change.
-- Pour l'instant (projet « dev ») : aucun SMS réel n'est envoyé. Les numéros de
-- test déclarés dans supabase/config.jsonc reçoivent leur code fixe sans passer ici ;
-- tout autre numéro reçoit un message d'erreur clair.
-- =============================================================================

create function public.envoyer_sms(evenement jsonb) returns jsonb
language plpgsql stable
set search_path = ''
as $$
begin
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 503,
    'message', 'Les SMS ne sont pas encore activés : utilisez un numéro de test.'
  ));
end;
$$;

revoke all on function public.envoyer_sms(jsonb) from public, anon, authenticated;
grant execute on function public.envoyer_sms(jsonb) to supabase_auth_admin;
