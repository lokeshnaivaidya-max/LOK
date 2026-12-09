-- LOK — Lock. Organize. Keep.
-- Migration 05 (Strictly Additive): Server-only operational security monitoring table
-- and expired rate-limit / monitoring retention cleanup helper.

-- 1. Operational Security Anomaly Events (non-secret hashed metadata only; service_role exclusively)
create table if not exists public.operational_security_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null check (
    event_type in (
      'rate_limit_exceeded',
      'origin_rejected',
      'auth_failed',
      'otp_verification_failed',
      'session_revoked',
      'authorization_rejected',
      'account_deleted',
      'vault_recovery_completed'
    )
  ),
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

-- 2. Maintenance helper to prune stale rate-limit windows and expired challenges (service_role only)
create or replace function public.cleanup_expired_rate_limits_and_events(
  p_rate_limit_age interval default interval '2 days',
  p_security_event_age interval default interval '30 days'
)
returns table (
  deleted_rate_limits integer,
  deleted_security_events integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := timezone('utc', now());
  v_rl_count integer := 0;
  v_ev_count integer := 0;
begin
  delete from public.api_rate_limits
   where updated_at < (v_now - p_rate_limit_age);
  get diagnostics v_rl_count = row_count;

  delete from public.operational_security_events
   where created_at < (v_now - p_security_event_age);
  get diagnostics v_ev_count = row_count;

  return query select v_rl_count, v_ev_count;
end;
$$;

revoke all on function public.cleanup_expired_rate_limits_and_events(interval, interval) from public, anon, authenticated;
grant execute on function public.cleanup_expired_rate_limits_and_events(interval, interval) to service_role;
