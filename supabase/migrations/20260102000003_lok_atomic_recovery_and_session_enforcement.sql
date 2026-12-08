-- LOK — Lock. Organize. Keep.
-- Migration 04 (20260102000003): Atomic server-enforced vault recovery,
-- revoked-session enforcement across RLS/RPCs, direct vault_configs write protection,
-- self-unrevocation prevention, and accurate server-only security event logging.

-- 1. Pin search_path on foundational helper triggers from Migration 01
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create or replace function public.prevent_ownership_transfer()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'Ownership transfer is not permitted.';
  end if;
  return new;
end;
$$;

-- 2. Session binding & active-session DB verification helpers
create or replace function public.current_jwt_session_key_hash()
returns text
language sql
stable
security definer
set search_path = public, auth, extensions
as $$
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
$$;

revoke all on function public.current_jwt_session_key_hash() from public, anon;
grant execute on function public.current_jwt_session_key_hash() to authenticated, service_role;

create or replace function public.user_session_is_active()
returns boolean
language sql
stable
security definer
set search_path = public, auth, extensions
as $$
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
$$;

revoke all on function public.user_session_is_active() from public, anon;
grant execute on function public.user_session_is_active() to authenticated, service_role;

create or replace function public.is_current_session_active()
returns boolean
language sql
stable
security definer
set search_path = public, auth, extensions
as $$
  select public.user_session_is_active();
$$;

revoke all on function public.is_current_session_active() from public, anon;
grant execute on function public.is_current_session_active() to authenticated;

revoke all on function public.user_has_verified_mfa() from public, anon;
grant execute on function public.user_has_verified_mfa() to authenticated;

revoke all on function public.user_satisfies_aal2() from public, anon;
grant execute on function public.user_satisfies_aal2() to authenticated;

-- 3. Lock down user_sessions against self-unrevocation, deletion, or session_key_hash spoofing
drop policy if exists "user_sessions_select_own" on public.user_sessions;
drop policy if exists "user_sessions_insert_own" on public.user_sessions;
drop policy if exists "user_sessions_update_own" on public.user_sessions;
drop policy if exists "user_sessions_delete_own" on public.user_sessions;

revoke delete on table public.user_sessions from anon, authenticated;

create or replace function public.guard_user_session_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
     or coalesce(current_setting('lok.allow_session_revocation', true), '') = 'on' then
    return new;
  end if;

  if old.revoked_at is not null then
    raise exception 'Revoked sessions cannot be modified or restored.';
  end if;

  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.session_key_hash is distinct from old.session_key_hash
     or new.created_at is distinct from old.created_at
     or new.revoked_at is distinct from old.revoked_at
     or new.revoked_scope is distinct from old.revoked_scope then
    raise exception 'Direct modification of session identity or revocation state is forbidden.';
  end if;

  return new;
end;
$$;

drop trigger if exists user_sessions_guard_update on public.user_sessions;
create trigger user_sessions_guard_update
  before update on public.user_sessions
  for each row execute function public.guard_user_session_update();

create policy "user_sessions_select_own"
  on public.user_sessions
  for select
  to authenticated
  using (
    auth.uid() = user_id
    and public.user_satisfies_aal2()
    and public.user_session_is_active()
  );

create policy "user_sessions_insert_own"
  on public.user_sessions
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and public.user_session_is_active()
    and revoked_at is null
    and revoked_scope is null
    and (
      public.current_jwt_session_key_hash() is null
      or session_key_hash = public.current_jwt_session_key_hash()
    )
  );

create policy "user_sessions_update_own"
  on public.user_sessions
  for update
  to authenticated
  using (
    auth.uid() = user_id
    and public.user_satisfies_aal2()
    and public.user_session_is_active()
  )
  with check (
    auth.uid() = user_id
    and public.user_satisfies_aal2()
    and public.user_session_is_active()
    and revoked_at is null
    and revoked_scope is null
    and (
      public.current_jwt_session_key_hash() is null
      or session_key_hash = public.current_jwt_session_key_hash()
    )
  );

-- 4. Prevent direct authenticated updates/deletes on vault_configs (all mutations go through service_role RPCs)
drop policy if exists "vault_configs_select_own" on public.vault_configs;
drop policy if exists "vault_configs_insert_own" on public.vault_configs;
drop policy if exists "vault_configs_update_own" on public.vault_configs;
drop policy if exists "vault_configs_delete_own" on public.vault_configs;

revoke update, delete on table public.vault_configs from anon, authenticated;

create policy "vault_configs_select_own"
  on public.vault_configs
  for select
  to authenticated
  using (
    auth.uid() = user_id
    and public.user_satisfies_aal2()
    and public.user_session_is_active()
  );

create policy "vault_configs_insert_own"
  on public.vault_configs
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and public.user_satisfies_aal2()
    and public.user_session_is_active()
  );

create or replace function public.log_vault_initialized_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.security_events (user_id, event_type, event_summary)
  values (
    new.user_id,
    'vault_initialized',
    case
      when new.recovery_wrapped_vek is not null
        then 'Encrypted vault initialized with Personal Recovery Kit.'
      else 'Encrypted vault initialized.'
    end
  );

  if new.recovery_wrapped_vek is not null then
    insert into public.security_events (user_id, event_type, event_summary)
    values (
      new.user_id,
      'recovery_key_created',
      'Initial 256-bit Personal Recovery Key enrolled.'
    );
  end if;

  return new;
end;
$$;

drop trigger if exists vault_configs_log_initialized on public.vault_configs;
create trigger vault_configs_log_initialized
  after insert on public.vault_configs
  for each row execute function public.log_vault_initialized_event();

-- 5. Enforce active session & AAL2 across user_profiles, vault_items, vault_collections, user_preferences
drop policy if exists "user_profiles_select_own" on public.user_profiles;
drop policy if exists "user_profiles_insert_own" on public.user_profiles;
drop policy if exists "user_profiles_update_own" on public.user_profiles;
drop policy if exists "user_profiles_delete_own" on public.user_profiles;

create or replace function public.guard_user_profile_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role' then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.created_at is distinct from old.created_at
     or new.welcome_email_sent_at is distinct from old.welcome_email_sent_at then
    raise exception 'Direct modification of protected profile fields is forbidden.';
  end if;

  return new;
end;
$$;

drop trigger if exists user_profiles_guard_protected on public.user_profiles;
create trigger user_profiles_guard_protected
  before update on public.user_profiles
  for each row execute function public.guard_user_profile_update();

create policy "user_profiles_select_own"
  on public.user_profiles
  for select
  to authenticated
  using (auth.uid() = id and public.user_session_is_active());

create policy "user_profiles_insert_own"
  on public.user_profiles
  for insert
  to authenticated
  with check (auth.uid() = id and public.user_session_is_active() and welcome_email_sent_at is null);

create policy "user_profiles_update_own"
  on public.user_profiles
  for update
  to authenticated
  using (auth.uid() = id and public.user_session_is_active())
  with check (auth.uid() = id and public.user_session_is_active());

create policy "user_profiles_delete_own"
  on public.user_profiles
  for delete
  to authenticated
  using (auth.uid() = id and public.user_session_is_active() and public.user_satisfies_aal2());

-- vault_items
drop policy if exists "vault_items_select_own" on public.vault_items;
drop policy if exists "vault_items_insert_own" on public.vault_items;
drop policy if exists "vault_items_update_own" on public.vault_items;
drop policy if exists "vault_items_delete_own" on public.vault_items;

create policy "vault_items_select_own"
  on public.vault_items
  for select
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2() and public.user_session_is_active());

create policy "vault_items_insert_own"
  on public.vault_items
  for insert
  to authenticated
  with check (auth.uid() = user_id and public.user_satisfies_aal2() and public.user_session_is_active());

create policy "vault_items_update_own"
  on public.vault_items
  for update
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2() and public.user_session_is_active())
  with check (auth.uid() = user_id and public.user_satisfies_aal2() and public.user_session_is_active());

create policy "vault_items_delete_own"
  on public.vault_items
  for delete
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2() and public.user_session_is_active());

-- vault_collections
drop policy if exists "vault_collections_select_own" on public.vault_collections;
drop policy if exists "vault_collections_insert_own" on public.vault_collections;
drop policy if exists "vault_collections_update_own" on public.vault_collections;
drop policy if exists "vault_collections_delete_own" on public.vault_collections;

create policy "vault_collections_select_own"
  on public.vault_collections
  for select
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2() and public.user_session_is_active());

create policy "vault_collections_insert_own"
  on public.vault_collections
  for insert
  to authenticated
  with check (auth.uid() = user_id and public.user_satisfies_aal2() and public.user_session_is_active());

create policy "vault_collections_update_own"
  on public.vault_collections
  for update
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2() and public.user_session_is_active())
  with check (auth.uid() = user_id and public.user_satisfies_aal2() and public.user_session_is_active());

create policy "vault_collections_delete_own"
  on public.vault_collections
  for delete
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2() and public.user_session_is_active());

-- user_preferences
drop policy if exists "user_preferences_select_own" on public.user_preferences;
drop policy if exists "user_preferences_insert_own" on public.user_preferences;
drop policy if exists "user_preferences_update_own" on public.user_preferences;
drop policy if exists "user_preferences_delete_own" on public.user_preferences;

create policy "user_preferences_select_own"
  on public.user_preferences
  for select
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2() and public.user_session_is_active());

create policy "user_preferences_insert_own"
  on public.user_preferences
  for insert
  to authenticated
  with check (auth.uid() = user_id and public.user_satisfies_aal2() and public.user_session_is_active());

create policy "user_preferences_update_own"
  on public.user_preferences
  for update
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2() and public.user_session_is_active())
  with check (auth.uid() = user_id and public.user_satisfies_aal2() and public.user_session_is_active());

create policy "user_preferences_delete_own"
  on public.user_preferences
  for delete
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2() and public.user_session_is_active());

-- 6. Prevent clients from forging server-critical security_events or mutating event rows directly
drop policy if exists "security_events_select_own" on public.security_events;
drop policy if exists "security_events_insert_own" on public.security_events;
drop policy if exists "security_events_update_read_own" on public.security_events;

revoke update, delete on table public.security_events from anon, authenticated;

create policy "security_events_select_own"
  on public.security_events
  for select
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2() and public.user_session_is_active());

create policy "security_events_insert_own"
  on public.security_events
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and public.user_satisfies_aal2()
    and public.user_session_is_active()
    and event_type in (
      'mfa_enabled',
      'mfa_disabled',
      'new_device',
      'backup_exported',
      'backup_imported',
      'passwords_imported'
    )
  );

-- 7. Upgrade authenticated RPCs to enforce user_session_is_active() + pinned grants
create or replace function public.sync_vault_item(
  p_id uuid,
  p_ciphertext text,
  p_iv text,
  p_encryption_version integer,
  p_expected_revision integer,
  p_deleted_at timestamptz default null
)
returns table (
  id uuid,
  revision integer,
  updated_at timestamptz,
  conflict boolean
)
language plpgsql
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_existing_rev integer;
  v_new_rev integer;
  v_updated_at timestamptz;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  if not public.user_session_is_active() then
    raise exception 'Current session has been revoked.';
  end if;

  if not public.user_satisfies_aal2() then
    raise exception 'Two-factor verification (AAL2) is required.';
  end if;

  select vi.revision
    into v_existing_rev
    from public.vault_items vi
   where vi.id = p_id
     and vi.user_id = v_uid
   for update;

  if not found then
    insert into public.vault_items (
      id, user_id, ciphertext, iv, encryption_version, revision, deleted_at
    ) values (
      p_id, v_uid, p_ciphertext, p_iv, p_encryption_version, 1, p_deleted_at
    )
    returning vault_items.revision, vault_items.updated_at
    into v_new_rev, v_updated_at;

    return query select p_id, v_new_rev, v_updated_at, false;
    return;
  end if;

  if v_existing_rev <> p_expected_revision then
    select vi.updated_at into v_updated_at from public.vault_items vi where vi.id = p_id and vi.user_id = v_uid;
    return query select p_id, v_existing_rev, v_updated_at, true;
    return;
  end if;

  update public.vault_items
     set ciphertext = p_ciphertext,
         iv = p_iv,
         encryption_version = p_encryption_version,
         revision = v_existing_rev + 1,
         deleted_at = p_deleted_at
   where vault_items.id = p_id
     and vault_items.user_id = v_uid
  returning vault_items.revision, vault_items.updated_at
  into v_new_rev, v_updated_at;

  return query select p_id, v_new_rev, v_updated_at, false;
end;
$$;

revoke all on function public.sync_vault_item(uuid, text, text, integer, integer, timestamptz) from public, anon;
grant execute on function public.sync_vault_item(uuid, text, text, integer, integer, timestamptz) to authenticated;

create or replace function public.revoke_other_user_sessions(
  p_keep_session_key_hash text
)
returns integer
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_keep_hash text;
  v_count integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  if not public.user_session_is_active() then
    raise exception 'Current session has been revoked.';
  end if;

  if not public.user_satisfies_aal2() then
    raise exception 'Two-factor verification (AAL2) is required.';
  end if;

  v_keep_hash := coalesce(public.current_jwt_session_key_hash(), p_keep_session_key_hash);

  perform set_config('lok.allow_session_revocation', 'on', true);
  update public.user_sessions
     set revoked_at = timezone('utc', now()),
         revoked_scope = 'others'
   where user_id = v_uid
     and revoked_at is null
     and session_key_hash <> v_keep_hash;
  get diagnostics v_count = row_count;
  perform set_config('lok.allow_session_revocation', 'off', true);

  if v_count > 0 then
    insert into public.security_events (user_id, event_type, event_summary)
    values (
      v_uid,
      'sessions_revoked',
      case
        when v_count = 1 then 'Revoked 1 other active session.'
        else 'Revoked ' || v_count || ' other active sessions.'
      end
    );
  end if;

  return v_count;
end;
$$;

revoke all on function public.revoke_other_user_sessions(text) from public, anon;
grant execute on function public.revoke_other_user_sessions(text) to authenticated;

create or replace function public.mark_security_events_read(
  p_event_ids uuid[] default null
)
returns integer
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_count integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  if not public.user_session_is_active() then
    raise exception 'Current session has been revoked.';
  end if;

  if not public.user_satisfies_aal2() then
    raise exception 'Two-factor verification (AAL2) is required.';
  end if;

  if p_event_ids is null then
    update public.security_events
       set read_at = timezone('utc', now())
     where user_id = v_uid
       and read_at is null;
  else
    update public.security_events
       set read_at = timezone('utc', now())
     where user_id = v_uid
       and read_at is null
       and id = any(p_event_ids);
  end if;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.mark_security_events_read(uuid[]) from public, anon;
grant execute on function public.mark_security_events_read(uuid[]) to authenticated;

-- 8. Atomic Server-Only Passphrase Recovery Completion RPC (service_role ONLY)
create or replace function public.complete_vault_recovery_atomic(
  p_user_id uuid,
  p_token_hmac text,
  p_session_binding_hash text,
  p_keep_session_key_hash text,
  p_kdf_algorithm text,
  p_kdf_iterations integer,
  p_kdf_salt text,
  p_wrapped_vek text,
  p_wrap_iv text,
  p_encryption_version integer default 1,
  p_expected_updated_at timestamptz default null
)
returns table (
  ok boolean,
  error_code text,
  revoked_sessions_count integer,
  config_id uuid,
  config_user_id uuid,
  config_kdf_algorithm text,
  config_kdf_iterations integer,
  config_kdf_salt text,
  config_wrapped_vek text,
  config_wrap_iv text,
  config_encryption_version integer,
  config_recovery_wrapped_vek text,
  config_recovery_wrap_iv text,
  config_recovery_kdf_salt text,
  config_recovery_key_fingerprint text,
  config_recovery_key_version integer,
  config_recovery_enabled_at timestamptz,
  config_recovery_rotated_at timestamptz,
  config_created_at timestamptz,
  config_updated_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := timezone('utc', now());
  v_auth public.action_authorizations%rowtype;
  v_cfg public.vault_configs%rowtype;
  v_revoked_count integer := 0;
begin
  -- Verify calling session is not revoked
  if exists (
    select 1
    from public.user_sessions s
    where s.user_id = p_user_id
      and s.session_key_hash = p_keep_session_key_hash
      and s.revoked_at is not null
  ) then
    return query select false, 'session_revoked'::text, 0,
      null::uuid, null::uuid, null::text, null::integer, null::text, null::text, null::text,
      null::integer, null::text, null::text, null::text, null::text, null::integer,
      null::timestamptz, null::timestamptz, null::timestamptz, null::timestamptz;
    return;
  end if;

  -- Lock vault configuration row FIRST so concurrent recovery/rotation/reset serializes safely
  select *
    into v_cfg
    from public.vault_configs vc
   where vc.user_id = p_user_id
   for update;

  if not found then
    return query select false, 'vault_not_found'::text, 0,
      null::uuid, null::uuid, null::text, null::integer, null::text, null::text, null::text,
      null::integer, null::text, null::text, null::text, null::text, null::integer,
      null::timestamptz, null::timestamptz, null::timestamptz, null::timestamptz;
    return;
  end if;

  if v_cfg.recovery_wrapped_vek is null
     or v_cfg.recovery_wrap_iv is null
     or v_cfg.recovery_kdf_salt is null then
    return query select false, 'recovery_not_configured'::text, 0,
      null::uuid, null::uuid, null::text, null::integer, null::text, null::text, null::text,
      null::integer, null::text, null::text, null::text, null::text, null::integer,
      null::timestamptz, null::timestamptz, null::timestamptz, null::timestamptz;
    return;
  end if;

  if p_expected_updated_at is not null and v_cfg.updated_at <> p_expected_updated_at then
    return query select false, 'vault_config_conflict'::text, 0,
      null::uuid, null::uuid, null::text, null::integer, null::text, null::text, null::text,
      null::integer, null::text, null::text, null::text, null::text, null::integer,
      null::timestamptz, null::timestamptz, null::timestamptz, null::timestamptz;
    return;
  end if;

  -- Lock & validate single-use OTP action authorization AFTER vault checks
  select *
    into v_auth
    from public.action_authorizations aa
   where aa.user_id = p_user_id
     and aa.purpose = 'vault_recovery'
     and aa.token_hmac = p_token_hmac
   for update;

  if not found
     or v_auth.consumed_at is not null
     or v_auth.expires_at <= v_now
     or v_auth.session_binding_hash <> p_session_binding_hash then
    return query select false, 'invalid_authorization'::text, 0,
      null::uuid, null::uuid, null::text, null::integer, null::text, null::text, null::text,
      null::integer, null::text, null::text, null::text, null::text, null::integer,
      null::timestamptz, null::timestamptz, null::timestamptz, null::timestamptz;
    return;
  end if;

  update public.action_authorizations
     set consumed_at = v_now
   where id = v_auth.id;

  update public.vault_configs
     set kdf_algorithm = p_kdf_algorithm,
         kdf_iterations = p_kdf_iterations,
         kdf_salt = p_kdf_salt,
         wrapped_vek = p_wrapped_vek,
         wrap_iv = p_wrap_iv,
         encryption_version = p_encryption_version
   where id = v_cfg.id
     and user_id = p_user_id
  returning * into v_cfg;

  perform set_config('lok.allow_session_revocation', 'on', true);
  update public.user_sessions
     set revoked_at = v_now,
         revoked_scope = 'recovery'
   where user_id = p_user_id
     and revoked_at is null
     and session_key_hash <> p_keep_session_key_hash;
  get diagnostics v_revoked_count = row_count;
  perform set_config('lok.allow_session_revocation', 'off', true);

  insert into public.security_events (user_id, event_type, event_summary)
  values (
    p_user_id,
    'passphrase_recovered',
    'Vault passphrase recovered with Personal Recovery Key.'
  );

  if v_revoked_count > 0 then
    insert into public.security_events (user_id, event_type, event_summary)
    values (
      p_user_id,
      'sessions_revoked',
      case
        when v_revoked_count = 1 then 'Revoked 1 other session following vault recovery.'
        else 'Revoked ' || v_revoked_count || ' other sessions following vault recovery.'
      end
    );
  end if;

  return query select
    true,
    'ok'::text,
    v_revoked_count,
    v_cfg.id,
    v_cfg.user_id,
    v_cfg.kdf_algorithm,
    v_cfg.kdf_iterations,
    v_cfg.kdf_salt,
    v_cfg.wrapped_vek,
    v_cfg.wrap_iv,
    v_cfg.encryption_version,
    v_cfg.recovery_wrapped_vek,
    v_cfg.recovery_wrap_iv,
    v_cfg.recovery_kdf_salt,
    v_cfg.recovery_key_fingerprint,
    v_cfg.recovery_key_version,
    v_cfg.recovery_enabled_at,
    v_cfg.recovery_rotated_at,
    v_cfg.created_at,
    v_cfg.updated_at;
end;
$$;

revoke all on function public.complete_vault_recovery_atomic(
  uuid, text, text, text, text, integer, text, text, text, integer, timestamptz
) from public, anon, authenticated;
grant execute on function public.complete_vault_recovery_atomic(
  uuid, text, text, text, text, integer, text, text, text, integer, timestamptz
) to service_role;

-- 9. Atomic Server-Only Vault Config Updates (passphrase rotate & recovery key lifecycle; service_role ONLY)
create or replace function public.update_vault_config_server(
  p_user_id uuid,
  p_action text,
  p_expected_updated_at timestamptz default null,
  p_kdf_algorithm text default null,
  p_kdf_iterations integer default null,
  p_kdf_salt text default null,
  p_wrapped_vek text default null,
  p_wrap_iv text default null,
  p_encryption_version integer default null,
  p_recovery_wrapped_vek text default null,
  p_recovery_wrap_iv text default null,
  p_recovery_kdf_salt text default null,
  p_recovery_key_fingerprint text default null,
  p_recovery_key_version integer default null
)
returns table (
  ok boolean,
  error_code text,
  recorded_event_type text,
  config_id uuid,
  config_user_id uuid,
  config_kdf_algorithm text,
  config_kdf_iterations integer,
  config_kdf_salt text,
  config_wrapped_vek text,
  config_wrap_iv text,
  config_encryption_version integer,
  config_recovery_wrapped_vek text,
  config_recovery_wrap_iv text,
  config_recovery_kdf_salt text,
  config_recovery_key_fingerprint text,
  config_recovery_key_version integer,
  config_recovery_enabled_at timestamptz,
  config_recovery_rotated_at timestamptz,
  config_created_at timestamptz,
  config_updated_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := timezone('utc', now());
  v_cfg public.vault_configs%rowtype;
  v_event_type text;
  v_event_summary text;
begin
  select *
    into v_cfg
    from public.vault_configs vc
   where vc.user_id = p_user_id
   for update;

  if not found then
    return query select false, 'vault_not_found'::text, null::text,
      null::uuid, null::uuid, null::text, null::integer, null::text, null::text, null::text,
      null::integer, null::text, null::text, null::text, null::text, null::integer,
      null::timestamptz, null::timestamptz, null::timestamptz, null::timestamptz;
    return;
  end if;

  if p_expected_updated_at is not null and v_cfg.updated_at <> p_expected_updated_at then
    return query select false, 'vault_config_conflict'::text, null::text,
      null::uuid, null::uuid, null::text, null::integer, null::text, null::text, null::text,
      null::integer, null::text, null::text, null::text, null::text, null::integer,
      null::timestamptz, null::timestamptz, null::timestamptz, null::timestamptz;
    return;
  end if;

  if p_action = 'passphrase_rotate' then
    update public.vault_configs
       set kdf_algorithm = p_kdf_algorithm,
           kdf_iterations = p_kdf_iterations,
           kdf_salt = p_kdf_salt,
           wrapped_vek = p_wrapped_vek,
           wrap_iv = p_wrap_iv,
           encryption_version = coalesce(p_encryption_version, encryption_version)
     where id = v_cfg.id
       and user_id = p_user_id
    returning * into v_cfg;

    v_event_type := 'passphrase_rotated';
    v_event_summary := 'Vault passphrase rotated cleanly.';

  elsif p_action in ('recovery_key_enroll', 'recovery_key_rotate') then
    if v_cfg.recovery_wrapped_vek is null then
      v_event_type := 'recovery_key_created';
      v_event_summary := 'Personal Recovery Key enrolled for encrypted vault recovery.';
    else
      v_event_type := 'recovery_key_rotated';
      v_event_summary := 'Personal Recovery Key regenerated (previous key invalidated).';
    end if;

    update public.vault_configs
       set recovery_wrapped_vek = p_recovery_wrapped_vek,
           recovery_wrap_iv = p_recovery_wrap_iv,
           recovery_kdf_salt = p_recovery_kdf_salt,
           recovery_key_fingerprint = p_recovery_key_fingerprint,
           recovery_key_version = coalesce(p_recovery_key_version, 1),
           recovery_enabled_at = coalesce(v_cfg.recovery_enabled_at, v_now),
           recovery_rotated_at = v_now
     where id = v_cfg.id
       and user_id = p_user_id
    returning * into v_cfg;

  elsif p_action = 'recovery_key_revoke' then
    update public.vault_configs
       set recovery_wrapped_vek = null,
           recovery_wrap_iv = null,
           recovery_kdf_salt = null,
           recovery_key_fingerprint = null,
           recovery_key_version = 0,
           recovery_enabled_at = null,
           recovery_rotated_at = null
     where id = v_cfg.id
       and user_id = p_user_id
    returning * into v_cfg;

    v_event_type := 'recovery_key_revoked';
    v_event_summary := 'Personal Recovery Key revoked by vault owner.';
  else
    return query select false, 'invalid_action'::text, null::text,
      null::uuid, null::uuid, null::text, null::integer, null::text, null::text, null::text,
      null::integer, null::text, null::text, null::text, null::text, null::integer,
      null::timestamptz, null::timestamptz, null::timestamptz, null::timestamptz;
    return;
  end if;

  insert into public.security_events (user_id, event_type, event_summary)
  values (p_user_id, v_event_type, v_event_summary);

  return query select
    true,
    'ok'::text,
    v_event_type,
    v_cfg.id,
    v_cfg.user_id,
    v_cfg.kdf_algorithm,
    v_cfg.kdf_iterations,
    v_cfg.kdf_salt,
    v_cfg.wrapped_vek,
    v_cfg.wrap_iv,
    v_cfg.encryption_version,
    v_cfg.recovery_wrapped_vek,
    v_cfg.recovery_wrap_iv,
    v_cfg.recovery_kdf_salt,
    v_cfg.recovery_key_fingerprint,
    v_cfg.recovery_key_version,
    v_cfg.recovery_enabled_at,
    v_cfg.recovery_rotated_at,
    v_cfg.created_at,
    v_cfg.updated_at;
end;
$$;

revoke all on function public.update_vault_config_server(
  uuid, text, timestamptz, text, integer, text, text, text, integer, text, text, text, text, integer
) from public, anon, authenticated;
grant execute on function public.update_vault_config_server(
  uuid, text, timestamptz, text, integer, text, text, text, integer, text, text, text, text, integer
) to service_role;

-- 10. Atomic Server-Only Vault Reset (deletes encrypted vault tables & logs vault_reset; service_role ONLY)
create or replace function public.reset_user_vault_atomic(
  p_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.vault_items where user_id = p_user_id;
  delete from public.vault_collections where user_id = p_user_id;
  delete from public.vault_configs where user_id = p_user_id;

  insert into public.security_events (user_id, event_type, event_summary)
  values (
    p_user_id,
    'vault_reset',
    'Encrypted vault reset by account owner while preserving OAuth account.'
  );

  return true;
end;
$$;

revoke all on function public.reset_user_vault_atomic(uuid) from public, anon, authenticated;
grant execute on function public.reset_user_vault_atomic(uuid) to service_role;
