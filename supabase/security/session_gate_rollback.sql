-- Emergency manual rollback of session functions only. Restores reviewed pre-release definitions.
-- Do not run automatically; first revert the application if necessary.
-- Keep the expanded authorization purposes: old app ignores them and existing authorization rows may use them.
begin;
set local lock_timeout = '5s';
CREATE OR REPLACE FUNCTION public.current_jwt_session_key_hash()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'extensions'
AS $function$
  select case
    when auth.uid() is null or nullif(auth.jwt() ->> 'session_id', '') is null then null
    else encode(
      digest(
        convert_to(auth.uid()::text || ':sid:' || (auth.jwt() ->> 'session_id'), 'utf8'),
        'sha256'
      ),
      'hex'
    )
  end;
$function$;
revoke all on function public.current_jwt_session_key_hash() from public, anon, authenticated, service_role;
grant execute on function public.current_jwt_session_key_hash() to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.lok_service_session_is_active(p_user_id uuid, p_session_id text, p_session_key_hash text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(p_session_key_hash = pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_user_id::text || ':sid:' || p_session_id, 'UTF8')), 'hex'), false)
    and exists (select 1 from auth.sessions s where s.id::text = p_session_id and s.user_id = p_user_id)
    and not exists (select 1 from public.user_sessions s where s.user_id = p_user_id and s.session_key_hash = p_session_key_hash and s.revoked_at is not null);
$function$;
revoke all on function public.lok_service_session_is_active(uuid,text,text) from public, anon, authenticated, service_role;
grant execute on function public.lok_service_session_is_active(uuid,text,text) to service_role;

CREATE OR REPLACE FUNCTION public.user_session_is_active()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'extensions'
AS $function$
  select
    auth.uid() is not null
    and not exists (
      select 1
      from public.user_sessions s
      where s.user_id = auth.uid()
        and public.current_jwt_session_key_hash() is not null
        and s.session_key_hash = public.current_jwt_session_key_hash()
        and s.revoked_at is not null
    )
    and (
      nullif(auth.jwt() ->> 'session_id', '') is null
      or exists (
        select 1
        from auth.sessions auth_s
        where auth_s.id::text = (auth.jwt() ->> 'session_id')
          and auth_s.user_id = auth.uid()
      )
    );
$function$;
revoke all on function public.user_session_is_active() from public, anon, authenticated, service_role;
grant execute on function public.user_session_is_active() to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_current_session_active()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'extensions'
AS $function$
  select public.user_session_is_active();
$function$;
revoke all on function public.is_current_session_active() from public, anon, authenticated, service_role;
grant execute on function public.is_current_session_active() to authenticated;

CREATE OR REPLACE FUNCTION public.user_has_verified_mfa()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
  select exists (
    select 1
    from auth.mfa_factors f
    where f.user_id = auth.uid()
      and f.status = 'verified'
  );
$function$;
revoke all on function public.user_has_verified_mfa() from public, anon, authenticated, service_role;
grant execute on function public.user_has_verified_mfa() to authenticated;

CREATE OR REPLACE FUNCTION public.user_satisfies_aal2()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
  select (not public.user_has_verified_mfa())
         or coalesce((auth.jwt() ->> 'aal') = 'aal2', false);
$function$;
revoke all on function public.user_satisfies_aal2() from public, anon, authenticated, service_role;
grant execute on function public.user_satisfies_aal2() to authenticated;
commit;
