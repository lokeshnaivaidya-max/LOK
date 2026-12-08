-- LOK — Lock. Organize. Keep.
-- Migration 02: Recovery keys, session management, notification preferences,
-- expanded security events, and AAL2 MFA-aware Row Level Security.

-- 1. User Profiles: strictly track one-time welcome dispatch
alter table public.user_profiles
  add column if not exists welcome_email_sent_at timestamptz;

-- 2. Vault Configs: optional Personal Recovery Kit key-wrapping columns
-- Note: plaintext recovery key is NEVER transmitted to or stored on the server.
alter table public.vault_configs
  add column if not exists recovery_wrapped_vek text,
  add column if not exists recovery_wrap_iv text,
  add column if not exists recovery_kdf_salt text,
  add column if not exists recovery_key_fingerprint text,
  add column if not exists recovery_key_version integer not null default 0,
  add column if not exists recovery_enabled_at timestamptz,
  add column if not exists recovery_rotated_at timestamptz;

alter table public.vault_configs
  drop constraint if exists vault_configs_recovery_lengths_chk,
  drop constraint if exists vault_configs_recovery_pair_chk,
  drop constraint if exists vault_configs_recovery_version_chk;

alter table public.vault_configs
  add constraint vault_configs_recovery_version_chk
    check (recovery_key_version >= 0),
  add constraint vault_configs_recovery_lengths_chk
    check (
      (recovery_wrapped_vek is null or char_length(recovery_wrapped_vek) >= 24)
      and (recovery_wrap_iv is null or char_length(recovery_wrap_iv) >= 12)
      and (recovery_kdf_salt is null or char_length(recovery_kdf_salt) >= 16)
      and (recovery_key_fingerprint is null or char_length(recovery_key_fingerprint) >= 8)
    ),
  add constraint vault_configs_recovery_pair_chk
    check (
      (
        recovery_wrapped_vek is null
        and recovery_wrap_iv is null
        and recovery_kdf_salt is null
        and recovery_key_fingerprint is null
      )
      or (
        recovery_wrapped_vek is not null
        and recovery_wrap_iv is not null
        and recovery_kdf_salt is not null
        and recovery_key_fingerprint is not null
        and recovery_key_version >= 1
      )
    );

-- 3. User Preferences: encrypted password history & security email alert toggles
alter table public.user_preferences
  add column if not exists password_history_enabled boolean not null default true,
  add column if not exists password_history_limit integer not null default 5,
  add column if not exists email_security_alerts boolean not null default true,
  add column if not exists email_new_device_alerts boolean not null default true;

alter table public.user_preferences
  drop constraint if exists user_preferences_password_history_limit_chk;

alter table public.user_preferences
  add constraint user_preferences_password_history_limit_chk
    check (password_history_limit between 1 and 25);

-- 4. Security Events: expanded audit/notification taxonomy + read acknowledgement
alter table public.security_events
  add column if not exists event_summary text,
  add column if not exists device_summary text,
  add column if not exists read_at timestamptz;

alter table public.security_events
  drop constraint if exists security_events_event_type_check,
  drop constraint if exists security_events_summary_len_chk,
  drop constraint if exists security_events_device_len_chk;

alter table public.security_events
  add constraint security_events_event_type_check
    check (
      event_type in (
        'vault_initialized',
        'passphrase_rotated',
        'passphrase_recovered',
        'recovery_key_created',
        'recovery_key_rotated',
        'recovery_key_revoked',
        'mfa_enabled',
        'mfa_disabled',
        'new_device',
        'sessions_revoked',
        'backup_exported',
        'backup_imported',
        'passwords_imported',
        'vault_reset'
      )
    ),
  add constraint security_events_summary_len_chk
    check (event_summary is null or char_length(event_summary) <= 200),
  add constraint security_events_device_len_chk
    check (device_summary is null or char_length(device_summary) <= 160);

create or replace function public.guard_security_event_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.event_type is distinct from old.event_type
     or new.event_summary is distinct from old.event_summary
     or new.device_summary is distinct from old.device_summary
     or new.created_at is distinct from old.created_at then
    raise exception 'Security event records are immutable except read_at acknowledgement.';
  end if;
  return new;
end;
$$;

drop trigger if exists security_events_guard_immutable on public.security_events;
create trigger security_events_guard_immutable
  before update on public.security_events
  for each row execute function public.guard_security_event_update();

-- 5. User Sessions & Recognized Devices (non-sensitive coarse metadata only)
create table if not exists public.user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_key_hash text not null check (char_length(session_key_hash) = 64),
  device_type text not null check (device_type in ('Desktop', 'Mobile', 'Tablet', 'Browser')),
  browser_name text not null check (char_length(browser_name) between 1 and 80),
  os_name text not null check (char_length(os_name) between 1 and 80),
  user_agent_summary text not null check (char_length(user_agent_summary) between 1 and 180),
  last_active_at timestamptz not null default timezone('utc', now()),
  revoked_at timestamptz,
  revoked_scope text check (
    revoked_scope is null or revoked_scope in ('self', 'others', 'global', 'recovery', 'admin')
  ),
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, session_key_hash)
);

create index if not exists idx_user_sessions_user_active
  on public.user_sessions (user_id, last_active_at desc);

alter table public.user_sessions enable row level security;

drop trigger if exists user_sessions_prevent_transfer on public.user_sessions;
create trigger user_sessions_prevent_transfer
  before update on public.user_sessions
  for each row execute function public.prevent_ownership_transfer();

-- 6. AAL2 MFA Helper Functions (enforces TOTP verification at DB layer when MFA is enrolled)
create or replace function public.user_has_verified_mfa()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from auth.mfa_factors f
    where f.user_id = auth.uid()
      and f.status = 'verified'
  );
$$;

create or replace function public.user_satisfies_aal2()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select (not public.user_has_verified_mfa())
         or coalesce((auth.jwt() ->> 'aal') = 'aal2', false);
$$;

revoke all on function public.user_has_verified_mfa() from public;
grant execute on function public.user_has_verified_mfa() to authenticated;

revoke all on function public.user_satisfies_aal2() from public;
grant execute on function public.user_satisfies_aal2() to authenticated;

-- 7. Upgrade Row Level Security policies on protected vault tables to enforce AAL2 when MFA is active
-- vault_configs
drop policy if exists "vault_configs_select_own" on public.vault_configs;
drop policy if exists "vault_configs_insert_own" on public.vault_configs;
drop policy if exists "vault_configs_update_own" on public.vault_configs;
drop policy if exists "vault_configs_delete_own" on public.vault_configs;

create policy "vault_configs_select_own"
  on public.vault_configs
  for select
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2());

create policy "vault_configs_insert_own"
  on public.vault_configs
  for insert
  to authenticated
  with check (auth.uid() = user_id and public.user_satisfies_aal2());

create policy "vault_configs_update_own"
  on public.vault_configs
  for update
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2())
  with check (auth.uid() = user_id and public.user_satisfies_aal2());

create policy "vault_configs_delete_own"
  on public.vault_configs
  for delete
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2());

-- vault_items
drop policy if exists "vault_items_select_own" on public.vault_items;
drop policy if exists "vault_items_insert_own" on public.vault_items;
drop policy if exists "vault_items_update_own" on public.vault_items;
drop policy if exists "vault_items_delete_own" on public.vault_items;

create policy "vault_items_select_own"
  on public.vault_items
  for select
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2());

create policy "vault_items_insert_own"
  on public.vault_items
  for insert
  to authenticated
  with check (auth.uid() = user_id and public.user_satisfies_aal2());

create policy "vault_items_update_own"
  on public.vault_items
  for update
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2())
  with check (auth.uid() = user_id and public.user_satisfies_aal2());

create policy "vault_items_delete_own"
  on public.vault_items
  for delete
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2());

-- vault_collections
drop policy if exists "vault_collections_select_own" on public.vault_collections;
drop policy if exists "vault_collections_insert_own" on public.vault_collections;
drop policy if exists "vault_collections_update_own" on public.vault_collections;
drop policy if exists "vault_collections_delete_own" on public.vault_collections;

create policy "vault_collections_select_own"
  on public.vault_collections
  for select
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2());

create policy "vault_collections_insert_own"
  on public.vault_collections
  for insert
  to authenticated
  with check (auth.uid() = user_id and public.user_satisfies_aal2());

create policy "vault_collections_update_own"
  on public.vault_collections
  for update
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2())
  with check (auth.uid() = user_id and public.user_satisfies_aal2());

create policy "vault_collections_delete_own"
  on public.vault_collections
  for delete
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2());

-- user_preferences
drop policy if exists "user_preferences_select_own" on public.user_preferences;
drop policy if exists "user_preferences_insert_own" on public.user_preferences;
drop policy if exists "user_preferences_update_own" on public.user_preferences;
drop policy if exists "user_preferences_delete_own" on public.user_preferences;

create policy "user_preferences_select_own"
  on public.user_preferences
  for select
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2());

create policy "user_preferences_insert_own"
  on public.user_preferences
  for insert
  to authenticated
  with check (auth.uid() = user_id and public.user_satisfies_aal2());

create policy "user_preferences_update_own"
  on public.user_preferences
  for update
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2())
  with check (auth.uid() = user_id and public.user_satisfies_aal2());

create policy "user_preferences_delete_own"
  on public.user_preferences
  for delete
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2());

-- security_events
drop policy if exists "security_events_select_own" on public.security_events;
drop policy if exists "security_events_insert_own" on public.security_events;
drop policy if exists "security_events_update_read_own" on public.security_events;

create policy "security_events_select_own"
  on public.security_events
  for select
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2());

create policy "security_events_insert_own"
  on public.security_events
  for insert
  to authenticated
  with check (auth.uid() = user_id and public.user_satisfies_aal2());

create policy "security_events_update_read_own"
  on public.security_events
  for update
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2())
  with check (auth.uid() = user_id and public.user_satisfies_aal2());

-- user_sessions policies
drop policy if exists "user_sessions_select_own" on public.user_sessions;
drop policy if exists "user_sessions_insert_own" on public.user_sessions;
drop policy if exists "user_sessions_update_own" on public.user_sessions;
drop policy if exists "user_sessions_delete_own" on public.user_sessions;

create policy "user_sessions_select_own"
  on public.user_sessions
  for select
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2());

create policy "user_sessions_insert_own"
  on public.user_sessions
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "user_sessions_update_own"
  on public.user_sessions
  for update
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2())
  with check (auth.uid() = user_id and public.user_satisfies_aal2());

create policy "user_sessions_delete_own"
  on public.user_sessions
  for delete
  to authenticated
  using (auth.uid() = user_id and public.user_satisfies_aal2());

-- 8. Harden sync_vault_item RPC (pinned search_path + AAL2 enforcement)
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

-- 9. Session management RPCs
create or replace function public.revoke_other_user_sessions(
  p_keep_session_key_hash text
)
returns integer
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_count integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;
  if not public.user_satisfies_aal2() then
    raise exception 'Two-factor verification (AAL2) is required.';
  end if;

  update public.user_sessions
     set revoked_at = timezone('utc', now()),
         revoked_scope = 'others'
   where user_id = v_uid
     and revoked_at is null
     and session_key_hash <> p_keep_session_key_hash;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.revoke_other_user_sessions(text) from public;
grant execute on function public.revoke_other_user_sessions(text) to authenticated;

create or replace function public.mark_security_events_read(
  p_event_ids uuid[] default null
)
returns integer
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_count integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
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

revoke all on function public.mark_security_events_read(uuid[]) from public;
grant execute on function public.mark_security_events_read(uuid[]) to authenticated;
