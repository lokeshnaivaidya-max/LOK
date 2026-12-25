-- The verified bearer token's Auth session must exist and not be revoked locally.
create or replace function public.lok_service_session_is_active(p_user_id uuid, p_session_id text, p_session_key_hash text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(p_session_key_hash = pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_user_id::text || ':sid:' || p_session_id, 'UTF8')), 'hex'), false)
    and exists (select 1 from auth.sessions s where s.id::text = p_session_id and s.user_id = p_user_id)
    and not exists (select 1 from public.user_sessions s where s.user_id = p_user_id and s.session_key_hash = p_session_key_hash and s.revoked_at is not null);
$$;
revoke all on function public.lok_service_session_is_active(uuid,text,text) from public, anon, authenticated;
grant execute on function public.lok_service_session_is_active(uuid,text,text) to service_role;

-- Evaluate request-scoped assertions once per statement, not per vault row.
alter policy "security_events_insert_own" on public."security_events" with check ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active()) AND (event_type = ANY (ARRAY['mfa_enabled'::text, 'mfa_disabled'::text, 'new_device'::text, 'backup_exported'::text, 'backup_imported'::text, 'passwords_imported'::text]))));
alter policy "security_events_select_own" on public."security_events" using ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active())));
alter policy "user_preferences_delete_own" on public."user_preferences" using ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active())));
alter policy "user_preferences_insert_own" on public."user_preferences" with check ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active())));
alter policy "user_preferences_select_own" on public."user_preferences" using ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active())));
alter policy "user_preferences_update_own" on public."user_preferences" using ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active()))) with check ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active())));
alter policy "user_profiles_delete_own" on public."user_profiles" using ((((select auth.uid()) = id) AND (select public.user_session_is_active()) AND (select public.user_satisfies_aal2())));
alter policy "user_profiles_insert_own" on public."user_profiles" with check ((((select auth.uid()) = id) AND (select public.user_session_is_active()) AND (welcome_email_sent_at IS NULL)));
alter policy "user_profiles_select_own" on public."user_profiles" using ((((select auth.uid()) = id) AND (select public.user_session_is_active())));
alter policy "user_profiles_update_own" on public."user_profiles" using ((((select auth.uid()) = id) AND (select public.user_session_is_active()))) with check ((((select auth.uid()) = id) AND (select public.user_session_is_active())));
alter policy "user_sessions_insert_own" on public."user_sessions" with check ((((select auth.uid()) = user_id) AND (select public.user_session_is_active()) AND (revoked_at IS NULL) AND (revoked_scope IS NULL) AND (((select public.current_jwt_session_key_hash()) IS NULL) OR (session_key_hash = (select public.current_jwt_session_key_hash())))));
alter policy "user_sessions_select_own" on public."user_sessions" using ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active())));
alter policy "user_sessions_update_own" on public."user_sessions" using ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active()))) with check ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active()) AND (revoked_at IS NULL) AND (revoked_scope IS NULL) AND (((select public.current_jwt_session_key_hash()) IS NULL) OR (session_key_hash = (select public.current_jwt_session_key_hash())))));
alter policy "vault_collections_delete_own" on public."vault_collections" using ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active())));
alter policy "vault_collections_insert_own" on public."vault_collections" with check ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active())));
alter policy "vault_collections_select_own" on public."vault_collections" using ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active())));
alter policy "vault_collections_update_own" on public."vault_collections" using ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active()))) with check ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active())));
alter policy "vault_configs_insert_own" on public."vault_configs" with check ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active())));
alter policy "vault_configs_select_own" on public."vault_configs" using ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active())));
alter policy "vault_items_delete_own" on public."vault_items" using ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active())));
alter policy "vault_items_insert_own" on public."vault_items" with check ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active())));
alter policy "vault_items_select_own" on public."vault_items" using ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active())));
alter policy "vault_items_update_own" on public."vault_items" using ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active()))) with check ((((select auth.uid()) = user_id) AND (select public.user_satisfies_aal2()) AND (select public.user_session_is_active())));

create index if not exists idx_action_authorizations_challenge_id on public.action_authorizations(challenge_id);
