-- LOK — Lock. Organize. Keep.
-- Migration 03: Server-only OTP challenges, single-use action authorizations,
-- persistent rate limiting across serverless instances, and email dispatch dedup log.

-- 1. Custom Email OTP Challenges (never directly readable or writable by browser clients)
create table if not exists public.otp_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recipient_email text not null,
  purpose text not null check (
    purpose in ('vault_recovery', 'recovery_key_manage', 'mfa_manage', 'account_delete')
  ),
  otp_hmac text not null check (char_length(otp_hmac) = 64),
  session_binding_hash text not null check (char_length(session_binding_hash) = 64),
  attempt_count integer not null default 0 check (attempt_count >= 0 and attempt_count <= 10),
  max_attempts integer not null default 5 check (max_attempts between 1 and 10),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  invalidated_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_otp_challenges_user_purpose_created
  on public.otp_challenges (user_id, purpose, created_at desc);

alter table public.otp_challenges enable row level security;
revoke all on table public.otp_challenges from anon, authenticated;

-- 2. Single-Use Scoped Action Authorizations (issued only after OTP verify + MFA checks)
create table if not exists public.action_authorizations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id uuid not null references public.otp_challenges(id) on delete cascade,
  purpose text not null check (
    purpose in ('vault_recovery', 'recovery_key_manage', 'mfa_manage', 'account_delete')
  ),
  token_hmac text not null unique check (char_length(token_hmac) = 64),
  session_binding_hash text not null check (char_length(session_binding_hash) = 64),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_action_auth_user_purpose
  on public.action_authorizations (user_id, purpose, expires_at desc);

alter table public.action_authorizations enable row level security;
revoke all on table public.action_authorizations from anon, authenticated;

-- 3. Persistent Rate Limiting Buckets across Vercel Serverless Instances
create table if not exists public.api_rate_limits (
  bucket_key text primary key check (char_length(bucket_key) between 3 and 220),
  window_started_at timestamptz not null,
  request_count integer not null default 1 check (request_count >= 1),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.api_rate_limits enable row level security;
revoke all on table public.api_rate_limits from anon, authenticated;

-- 4. Email Dispatch Audit & Deduplication Log (stores event type and timestamp only; zero OTPs/secrets)
create table if not exists public.email_dispatch_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  template text not null,
  event_key text not null,
  dedup_key text,
  status text not null check (status in ('sent', 'failed', 'skipped')),
  created_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists idx_email_dispatch_dedup_unique
  on public.email_dispatch_log (user_id, dedup_key)
  where dedup_key is not null;

create index if not exists idx_email_dispatch_user_created
  on public.email_dispatch_log (user_id, created_at desc);

alter table public.email_dispatch_log enable row level security;
revoke all on table public.email_dispatch_log from anon, authenticated;

-- 5. Atomic Rate Limit Function (service_role only)
create or replace function public.check_and_increment_rate_limit(
  p_bucket_key text,
  p_window_seconds integer,
  p_max_requests integer
)
returns table (
  allowed boolean,
  current_count integer,
  retry_after_seconds integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := timezone('utc', now());
  v_row public.api_rate_limits%rowtype;
  v_elapsed integer;
begin
  if p_window_seconds < 1 or p_max_requests < 1 then
    raise exception 'Invalid rate limit window or threshold.';
  end if;

  insert into public.api_rate_limits (bucket_key, window_started_at, request_count, updated_at)
  values (p_bucket_key, v_now, 1, v_now)
  on conflict (bucket_key) do update
    set request_count = case
          when extract(epoch from (v_now - public.api_rate_limits.window_started_at)) >= p_window_seconds
            then 1
          else public.api_rate_limits.request_count + 1
        end,
        window_started_at = case
          when extract(epoch from (v_now - public.api_rate_limits.window_started_at)) >= p_window_seconds
            then v_now
          else public.api_rate_limits.window_started_at
        end,
        updated_at = v_now
  returning * into v_row;

  v_elapsed := greatest(0, floor(extract(epoch from (v_now - v_row.window_started_at)))::integer);

  if v_row.request_count > p_max_requests then
    return query select false, v_row.request_count, greatest(1, p_window_seconds - v_elapsed);
    return;
  end if;

  return query select true, v_row.request_count, 0;
end;
$$;

revoke all on function public.check_and_increment_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_and_increment_rate_limit(text, integer, integer) to service_role;

-- 6. Atomic OTP Challenge Issuance (invalidates active prior codes for same user & purpose, enforces 60s cooldown)
create or replace function public.issue_otp_challenge(
  p_user_id uuid,
  p_recipient_email text,
  p_purpose text,
  p_otp_hmac text,
  p_session_binding_hash text,
  p_ttl_seconds integer default 300,
  p_cooldown_seconds integer default 60,
  p_max_attempts integer default 5
)
returns table (
  challenge_id uuid,
  expires_at timestamptz,
  cooldown_remaining_seconds integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := timezone('utc', now());
  v_last_created timestamptz;
  v_elapsed integer;
  v_new_id uuid;
  v_expires timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext(p_user_id::text || ':' || p_purpose));

  select oc.created_at
    into v_last_created
    from public.otp_challenges oc
   where oc.user_id = p_user_id
     and oc.purpose = p_purpose
     and oc.consumed_at is null
     and oc.invalidated_at is null
     and oc.expires_at > v_now
   order by oc.created_at desc
   limit 1;

  if found then
    v_elapsed := floor(extract(epoch from (v_now - v_last_created)))::integer;
    if v_elapsed < p_cooldown_seconds then
      return query select null::uuid, null::timestamptz, greatest(1, p_cooldown_seconds - v_elapsed);
      return;
    end if;
  end if;

  update public.otp_challenges
     set invalidated_at = v_now
   where user_id = p_user_id
     and purpose = p_purpose
     and consumed_at is null
     and invalidated_at is null;

  v_expires := v_now + make_interval(secs => p_ttl_seconds);

  insert into public.otp_challenges (
    user_id,
    recipient_email,
    purpose,
    otp_hmac,
    session_binding_hash,
    max_attempts,
    expires_at
  ) values (
    p_user_id,
    p_recipient_email,
    p_purpose,
    p_otp_hmac,
    p_session_binding_hash,
    p_max_attempts,
    v_expires
  )
  returning id into v_new_id;

  return query select v_new_id, v_expires, 0;
end;
$$;

revoke all on function public.issue_otp_challenge(uuid, text, text, text, text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.issue_otp_challenge(uuid, text, text, text, text, integer, integer, integer) to service_role;

-- 7. Atomic Single-Use OTP Verification & Action Authorization Issuance
create or replace function public.verify_and_consume_otp_challenge(
  p_challenge_id uuid,
  p_user_id uuid,
  p_purpose text,
  p_otp_hmac text,
  p_session_binding_hash text,
  p_auth_token_hmac text,
  p_auth_ttl_seconds integer default 600
)
returns table (
  verified boolean,
  error_code text,
  remaining_attempts integer,
  auth_expires_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := timezone('utc', now());
  v_row public.otp_challenges%rowtype;
  v_auth_exp timestamptz;
begin
  select *
    into v_row
    from public.otp_challenges oc
   where oc.id = p_challenge_id
     and oc.user_id = p_user_id
     and oc.purpose = p_purpose
   for update;

  if not found then
    return query select false, 'challenge_not_found', 0, null::timestamptz;
    return;
  end if;

  if v_row.consumed_at is not null then
    return query select false, 'already_used', 0, null::timestamptz;
    return;
  end if;

  if v_row.invalidated_at is not null then
    return query select false, 'challenge_superseded', 0, null::timestamptz;
    return;
  end if;

  if v_row.expires_at <= v_now then
    update public.otp_challenges set invalidated_at = v_now where id = v_row.id;
    return query select false, 'expired', 0, null::timestamptz;
    return;
  end if;

  if v_row.session_binding_hash <> p_session_binding_hash then
    return query select false, 'session_mismatch', greatest(0, v_row.max_attempts - v_row.attempt_count), null::timestamptz;
    return;
  end if;

  if v_row.attempt_count >= v_row.max_attempts then
    update public.otp_challenges set invalidated_at = v_now where id = v_row.id;
    return query select false, 'max_attempts_exceeded', 0, null::timestamptz;
    return;
  end if;

  -- Constant-length SHA-256 hex digest comparison inside locked transaction
  if v_row.otp_hmac <> p_otp_hmac then
    update public.otp_challenges
       set attempt_count = attempt_count + 1,
           invalidated_at = case when attempt_count + 1 >= max_attempts then v_now else null end
     where id = v_row.id;
    return query select false, 'invalid_code', greatest(0, v_row.max_attempts - (v_row.attempt_count + 1)), null::timestamptz;
    return;
  end if;

  update public.otp_challenges
     set consumed_at = v_now,
         attempt_count = attempt_count + 1
   where id = v_row.id;

  v_auth_exp := v_now + make_interval(secs => p_auth_ttl_seconds);

  insert into public.action_authorizations (
    user_id,
    challenge_id,
    purpose,
    token_hmac,
    session_binding_hash,
    expires_at
  ) values (
    p_user_id,
    v_row.id,
    p_purpose,
    p_auth_token_hmac,
    p_session_binding_hash,
    v_auth_exp
  );

  return query select true, 'ok', 0, v_auth_exp;
end;
$$;

revoke all on function public.verify_and_consume_otp_challenge(uuid, uuid, text, text, text, text, integer) from public, anon, authenticated;
grant execute on function public.verify_and_consume_otp_challenge(uuid, uuid, text, text, text, text, integer) to service_role;

-- 8. Atomic Single-Use Action Authorization Consumption
create or replace function public.consume_action_authorization(
  p_user_id uuid,
  p_purpose text,
  p_token_hmac text,
  p_session_binding_hash text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := timezone('utc', now());
  v_row public.action_authorizations%rowtype;
begin
  select *
    into v_row
    from public.action_authorizations aa
   where aa.user_id = p_user_id
     and aa.purpose = p_purpose
     and aa.token_hmac = p_token_hmac
   for update;

  if not found then
    return false;
  end if;

  if v_row.consumed_at is not null or v_row.expires_at <= v_now then
    return false;
  end if;

  if v_row.session_binding_hash <> p_session_binding_hash then
    return false;
  end if;

  update public.action_authorizations
     set consumed_at = v_now
   where id = v_row.id;

  return true;
end;
$$;

revoke all on function public.consume_action_authorization(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.consume_action_authorization(uuid, text, text, text) to service_role;

-- 9. Atomic One-Time Welcome Email Claim (prevents duplicate welcome emails under race conditions)
create or replace function public.claim_welcome_email_dispatch(
  p_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated uuid;
begin
  update public.user_profiles
     set welcome_email_sent_at = timezone('utc', now())
   where id = p_user_id
     and welcome_email_sent_at is null
  returning id into v_updated;

  return v_updated is not null;
end;
$$;

revoke all on function public.claim_welcome_email_dispatch(uuid) from public, anon, authenticated;
grant execute on function public.claim_welcome_email_dispatch(uuid) to service_role;
