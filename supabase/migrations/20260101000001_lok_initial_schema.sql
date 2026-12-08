-- LOK — Lock. Organize. Keep.
-- Initial zero-knowledge vault schema with strict Row Level Security (RLS)

create extension if not exists pgcrypto;

-- Helper: keep updated_at current
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- Helper: block ownership reassignment on update
create or replace function public.prevent_ownership_transfer()
returns trigger
language plpgsql
as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'Ownership transfer is not permitted.';
  end if;
  return new;
end;
$$;

-- 1. User Profiles (non-sensitive identity metadata synced from Supabase Auth)
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  auth_provider text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.user_profiles enable row level security;

create policy "user_profiles_select_own"
  on public.user_profiles
  for select
  to authenticated
  using (auth.uid() = id);

create policy "user_profiles_insert_own"
  on public.user_profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

create policy "user_profiles_update_own"
  on public.user_profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "user_profiles_delete_own"
  on public.user_profiles
  for delete
  to authenticated
  using (auth.uid() = id);

create trigger user_profiles_updated_at
  before update on public.user_profiles
  for each row execute function public.set_updated_at();

-- 2. Vault Encryption Configuration (key-wrapping metadata only; never passphrase)
create table if not exists public.vault_configs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  kdf_algorithm text not null check (kdf_algorithm in ('PBKDF2-SHA256')),
  kdf_iterations integer not null check (kdf_iterations >= 300000 and kdf_iterations <= 5000000),
  kdf_salt text not null check (char_length(kdf_salt) >= 16),
  wrapped_vek text not null check (char_length(wrapped_vek) >= 24),
  wrap_iv text not null check (char_length(wrap_iv) >= 12),
  encryption_version integer not null default 1 check (encryption_version >= 1),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.vault_configs enable row level security;

create policy "vault_configs_select_own"
  on public.vault_configs
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "vault_configs_insert_own"
  on public.vault_configs
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "vault_configs_update_own"
  on public.vault_configs
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "vault_configs_delete_own"
  on public.vault_configs
  for delete
  to authenticated
  using (auth.uid() = user_id);

create trigger vault_configs_updated_at
  before update on public.vault_configs
  for each row execute function public.set_updated_at();

create trigger vault_configs_prevent_transfer
  before update on public.vault_configs
  for each row execute function public.prevent_ownership_transfer();

-- 3. Encrypted Vault Items (all sensitive fields and metadata live inside ciphertext)
create table if not exists public.vault_items (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  ciphertext text not null check (char_length(ciphertext) >= 16),
  iv text not null check (char_length(iv) >= 12),
  encryption_version integer not null default 1 check (encryption_version >= 1),
  revision integer not null default 1 check (revision >= 1),
  deleted_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_vault_items_user_updated
  on public.vault_items (user_id, updated_at desc);

alter table public.vault_items enable row level security;

create policy "vault_items_select_own"
  on public.vault_items
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "vault_items_insert_own"
  on public.vault_items
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "vault_items_update_own"
  on public.vault_items
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "vault_items_delete_own"
  on public.vault_items
  for delete
  to authenticated
  using (auth.uid() = user_id);

create trigger vault_items_updated_at
  before update on public.vault_items
  for each row execute function public.set_updated_at();

create trigger vault_items_prevent_transfer
  before update on public.vault_items
  for each row execute function public.prevent_ownership_transfer();

-- 4. Encrypted Custom Collections
create table if not exists public.vault_collections (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  ciphertext text not null check (char_length(ciphertext) >= 16),
  iv text not null check (char_length(iv) >= 12),
  encryption_version integer not null default 1 check (encryption_version >= 1),
  revision integer not null default 1 check (revision >= 1),
  deleted_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_vault_collections_user_updated
  on public.vault_collections (user_id, updated_at desc);

alter table public.vault_collections enable row level security;

create policy "vault_collections_select_own"
  on public.vault_collections
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "vault_collections_insert_own"
  on public.vault_collections
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "vault_collections_update_own"
  on public.vault_collections
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "vault_collections_delete_own"
  on public.vault_collections
  for delete
  to authenticated
  using (auth.uid() = user_id);

create trigger vault_collections_updated_at
  before update on public.vault_collections
  for each row execute function public.set_updated_at();

create trigger vault_collections_prevent_transfer
  before update on public.vault_collections
  for each row execute function public.prevent_ownership_transfer();

-- 5. User Preferences (non-sensitive UI and auto-lock settings)
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  auto_lock_minutes integer not null default 10 check (auto_lock_minutes between 1 and 120),
  reveal_duration_seconds integer not null default 20 check (reveal_duration_seconds between 5 and 120),
  clipboard_clear_seconds integer not null default 30 check (clipboard_clear_seconds between 5 and 180),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.user_preferences enable row level security;

create policy "user_preferences_select_own"
  on public.user_preferences
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "user_preferences_insert_own"
  on public.user_preferences
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "user_preferences_update_own"
  on public.user_preferences
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "user_preferences_delete_own"
  on public.user_preferences
  for delete
  to authenticated
  using (auth.uid() = user_id);

create trigger user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

create trigger user_preferences_prevent_transfer
  before update on public.user_preferences
  for each row execute function public.prevent_ownership_transfer();

-- 6. Non-sensitive Operational Security Events
create table if not exists public.security_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (
    event_type in (
      'vault_initialized',
      'passphrase_rotated',
      'backup_exported',
      'backup_imported',
      'vault_reset'
    )
  ),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_security_events_user_created
  on public.security_events (user_id, created_at desc);

alter table public.security_events enable row level security;

create policy "security_events_select_own"
  on public.security_events
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "security_events_insert_own"
  on public.security_events
  for insert
  to authenticated
  with check (auth.uid() = user_id);

-- 7. Automatic profile & default preferences creation on OAuth signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (id, email, full_name, avatar_url, auth_provider)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_app_meta_data ->> 'provider'
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(excluded.full_name, public.user_profiles.full_name),
        avatar_url = coalesce(excluded.avatar_url, public.user_profiles.avatar_url),
        auth_provider = coalesce(excluded.auth_provider, public.user_profiles.auth_provider);

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 8. Optimistic Revision-Checked Vault Item Save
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
    select vi.updated_at into v_updated_at from public.vault_items vi where vi.id = p_id;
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
