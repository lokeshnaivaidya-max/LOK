-- LOK — Lock. Organize. Keep.
-- Migration 06 (Strictly Additive & Self-Contained for Prerequisites):
-- Persistent exactly-once welcome email delivery tracking, backfill protection
-- for all pre-existing accounts, bounded retries, ambiguous SMTP state guard,
-- and extended operational security monitoring events.

-- 0. Ensure helper trigger function & prerequisite columns/tables exist safely
-- (defensive guards in case earlier migrations were partially applied)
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

alter table if exists public.user_profiles
  add column if not exists welcome_email_sent_at timestamptz;

create table if not exists public.operational_security_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  route text not null check (char_length(route) between 1 and 80),
  ip_hash text,
  user_id_hash text,
  detail text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_op_security_events_created
  on public.operational_security_events (created_at desc);

create index if not exists idx_op_security_events_type_created
  on public.operational_security_events (event_type, created_at desc);

alter table public.operational_security_events enable row level security;
revoke all on table public.operational_security_events from anon, authenticated;
grant select, insert, delete on table public.operational_security_events to service_role;

-- 1. Durable server-only welcome email delivery state (never readable/writable by clients)
create table if not exists public.welcome_email_deliveries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null check (
    status in ('processing', 'sent', 'failed_retryable', 'ambiguous', 'skipped_existing')
  ),
  attempts integer not null default 0 check (attempts >= 0 and attempts <= 10),
  next_retry_at timestamptz,
  sent_at timestamptz,
  message_id text,
  last_error_code text,
  claimed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_welcome_email_deliveries_status_retry
  on public.welcome_email_deliveries (status, next_retry_at);

alter table public.welcome_email_deliveries enable row level security;
revoke all on table public.welcome_email_deliveries from anon, authenticated;
grant select, insert, update, delete on table public.welcome_email_deliveries to service_role;

drop trigger if exists welcome_email_deliveries_updated_at on public.welcome_email_deliveries;
create trigger welcome_email_deliveries_updated_at
  before update on public.welcome_email_deliveries
  for each row execute function public.set_updated_at();

-- 2. Protect ALL pre-existing accounts so they NEVER receive retroactive welcome emails
insert into public.welcome_email_deliveries (
  user_id,
  status,
  attempts,
  sent_at,
  claimed_at
)
select
  u.id,
  case
    when up.welcome_email_sent_at is not null then 'sent'
    else 'skipped_existing'
  end,
  0,
  up.welcome_email_sent_at,
  timezone('utc', now())
from auth.users u
left join public.user_profiles up on up.id = u.id
on conflict (user_id) do nothing;

-- 3. Allow non-sensitive welcome email failure/ambiguous audit types in operational_security_events
alter table public.operational_security_events
  drop constraint if exists operational_security_events_event_type_check;

alter table public.operational_security_events
  add constraint operational_security_events_event_type_check
    check (
      event_type in (
        'rate_limit_exceeded',
        'origin_rejected',
        'auth_failed',
        'otp_verification_failed',
        'session_revoked',
        'authorization_rejected',
        'account_deleted',
        'vault_recovery_completed',
        'welcome_email_failed',
        'welcome_email_ambiguous'
      )
    );

-- 4. Atomic welcome email delivery claim RPC (service_role only)
create or replace function public.claim_welcome_email_delivery(
  p_user_id uuid,
  p_max_attempts integer default 3,
  p_stale_processing_seconds integer default 120
)
returns table (
  should_send boolean,
  reason text,
  attempts integer
)
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_now timestamptz := timezone('utc', now());
  v_max_attempts integer := greatest(1, least(coalesce(p_max_attempts, 3), 5));
  v_stale_secs integer := greatest(30, coalesce(p_stale_processing_seconds, 120));
  v_row public.welcome_email_deliveries%rowtype;
  v_profile_sent_at timestamptz;
  v_has_vault boolean := false;
  v_next_attempts integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('welcome_email:' || p_user_id::text));

  select *
    into v_row
    from public.welcome_email_deliveries wed
   where wed.user_id = p_user_id
   for update;

  if not found then
    select up.welcome_email_sent_at
      into v_profile_sent_at
      from public.user_profiles up
     where up.id = p_user_id;

    select exists(
      select 1 from public.vault_configs vc where vc.user_id = p_user_id
    )
      into v_has_vault;

    if v_profile_sent_at is not null then
      insert into public.welcome_email_deliveries (
        user_id, status, attempts, sent_at, claimed_at
      ) values (
        p_user_id, 'sent', 0, v_profile_sent_at, v_now
      );
      return query select false, 'sent', 0;
      return;
    end if;

    if v_has_vault then
      insert into public.welcome_email_deliveries (
        user_id, status, attempts, claimed_at
      ) values (
        p_user_id, 'skipped_existing', 0, v_now
      );
      return query select false, 'skipped_existing', 0;
      return;
    end if;

    insert into public.welcome_email_deliveries (
      user_id, status, attempts, claimed_at
    ) values (
      p_user_id, 'processing', 1, v_now
    );

    return query select true, 'claimed', 1;
    return;
  end if;

  if v_row.status in ('sent', 'ambiguous', 'skipped_existing') then
    return query select false, v_row.status, v_row.attempts;
    return;
  end if;

  if v_row.status = 'processing'
     and v_row.claimed_at is not null
     and v_row.claimed_at > (v_now - make_interval(secs => v_stale_secs)) then
    return query select false, 'in_progress', v_row.attempts;
    return;
  end if;

  if v_row.attempts >= v_max_attempts then
    return query select false, 'max_attempts_reached', v_row.attempts;
    return;
  end if;

  if v_row.status = 'failed_retryable'
     and v_row.next_retry_at is not null
     and v_row.next_retry_at > v_now then
    return query select false, 'retry_backoff', v_row.attempts;
    return;
  end if;

  v_next_attempts := v_row.attempts + 1;

  update public.welcome_email_deliveries
     set status = 'processing',
         attempts = v_next_attempts,
         claimed_at = v_now,
         next_retry_at = null
   where user_id = p_user_id;

  return query select true, 'claimed', v_next_attempts;
end;
$$;

revoke all on function public.claim_welcome_email_delivery(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_welcome_email_delivery(uuid, integer, integer) to service_role;

-- 5. Finalize welcome email delivery outcome (service_role only)
create or replace function public.finalize_welcome_email_delivery(
  p_user_id uuid,
  p_outcome text,
  p_message_id text default null,
  p_error_code text default null,
  p_retry_delay_seconds integer default 300
)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_now timestamptz := timezone('utc', now());
  v_delay integer := greatest(30, least(coalesce(p_retry_delay_seconds, 300), 3600));
begin
  perform pg_advisory_xact_lock(hashtext('welcome_email:' || p_user_id::text));

  if p_outcome = 'sent' then
    update public.welcome_email_deliveries
       set status = 'sent',
           sent_at = coalesce(sent_at, v_now),
           message_id = left(coalesce(p_message_id, ''), 240),
           last_error_code = null,
           next_retry_at = null
     where user_id = p_user_id;

    begin
      update public.user_profiles
         set welcome_email_sent_at = coalesce(welcome_email_sent_at, v_now)
       where id = p_user_id;
    exception when others then
      -- Secondary legacy column sync must never roll back primary welcome_email_deliveries state
      null;
    end;

    return;
  end if;

  if p_outcome = 'ambiguous' then
    update public.welcome_email_deliveries
       set status = 'ambiguous',
           last_error_code = left(coalesce(p_error_code, 'smtp_ambiguous'), 80),
           next_retry_at = null
     where user_id = p_user_id;
    return;
  end if;

  update public.welcome_email_deliveries
     set status = 'failed_retryable',
         last_error_code = left(coalesce(p_error_code, 'smtp_send_failed'), 80),
         next_retry_at = v_now + make_interval(secs => v_delay)
   where user_id = p_user_id;
end;
$$;

revoke all on function public.finalize_welcome_email_delivery(uuid, text, text, text, integer) from public, anon, authenticated;
grant execute on function public.finalize_welcome_email_delivery(uuid, text, text, text, integer) to service_role;
