begin;
set local lock_timeout = '5s';
-- Staging candidate; do not execute against production without integration tests.
-- Promote to a versioned migration using the Supabase CLI after staging validation.
-- No user rows, ciphertext, encryption formats, or credentials are modified.

create or replace function public.current_jwt_session_key_hash()
returns text language sql stable security invoker set search_path = '' as $$
  select case when auth.uid() is null or nullif(auth.jwt() ->> 'session_id', '') is null
    then null
    else pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
      auth.uid()::text || ':sid:' || (auth.jwt() ->> 'session_id'), 'UTF8')), 'hex')
  end;
$$;
revoke all on function public.current_jwt_session_key_hash() from public, anon;
grant execute on function public.current_jwt_session_key_hash() to authenticated;

create or replace function public.lok_service_session_is_active(p_user_id uuid, p_session_id text, p_session_key_hash text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(p_session_key_hash = pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
    p_user_id::text || ':sid:' || p_session_id, 'UTF8')), 'hex'), false)
    and exists (select 1 from auth.sessions s where s.id::text = p_session_id and s.user_id = p_user_id
      and (s.not_after is null or s.not_after > pg_catalog.now()))
    and not exists (select 1 from public.user_sessions s where s.user_id = p_user_id
      and s.session_key_hash = p_session_key_hash and s.revoked_at is not null);
$$;
revoke all on function public.lok_service_session_is_active(uuid,text,text) from public, anon, authenticated;
grant execute on function public.lok_service_session_is_active(uuid,text,text) to service_role;

create or replace function public.user_session_is_active()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
    and coalesce(auth.jwt() ->> 'is_anonymous', 'false') <> 'true'
    and nullif(auth.jwt() ->> 'session_id', '') is not null
    and public.lok_service_session_is_active(auth.uid(), auth.jwt() ->> 'session_id', public.current_jwt_session_key_hash());
$$;
revoke all on function public.user_session_is_active() from public, anon;
grant execute on function public.user_session_is_active() to authenticated, service_role;

create or replace function public.is_current_session_active()
returns boolean language sql stable security invoker set search_path = '' as $$
  select public.user_session_is_active();
$$;
revoke all on function public.is_current_session_active() from public, anon;
grant execute on function public.is_current_session_active() to authenticated;

create or replace function public.user_has_verified_mfa()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified');
$$;
revoke all on function public.user_has_verified_mfa() from public, anon;
grant execute on function public.user_has_verified_mfa() to authenticated;

create or replace function public.user_satisfies_aal2()
returns boolean language sql stable security invoker set search_path = '' as $$
  select auth.uid() is not null and (not public.user_has_verified_mfa()
    or coalesce(auth.jwt() ->> 'aal' = 'aal2', false));
$$;
revoke all on function public.user_satisfies_aal2() from public, anon;
grant execute on function public.user_satisfies_aal2() to authenticated;


-- Staging-only: expand scoped, one-time authorization purposes. No data rewrite.

alter table public.otp_challenges drop constraint otp_challenges_purpose_check,
  add constraint otp_challenges_purpose_check check (purpose in
    ('vault_recovery','recovery_key_manage','mfa_manage','account_delete','vault_reset','passphrase_rotate'));
alter table public.action_authorizations drop constraint action_authorizations_purpose_check,
  add constraint action_authorizations_purpose_check check (purpose in
    ('vault_recovery','recovery_key_manage','mfa_manage','account_delete','vault_reset','passphrase_rotate'));
commit;
