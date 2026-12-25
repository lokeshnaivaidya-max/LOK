-- Retain operational metadata according to the existing incident-response policy.
-- Never touch vault data, profiles, user-facing security history or device records.
create or replace function public.cleanup_expired_rate_limits_and_events(
    p_rate_limit_age interval default interval '2 days',
    p_security_event_age interval default interval '30 days')
returns table(deleted_rate_limits integer, deleted_security_events integer)
language plpgsql security definer set search_path = '' as $$
begin
  if p_rate_limit_age is null or p_security_event_age is null
      or p_rate_limit_age < interval '2 days' or p_security_event_age < interval '30 days' then
    raise exception 'Retention cannot be shorter than policy';
  end if;
  delete from public.api_rate_limits where updated_at < now() - p_rate_limit_age;
  get diagnostics deleted_rate_limits = row_count;
  delete from public.operational_security_events where created_at < now() - p_security_event_age;
  get diagnostics deleted_security_events = row_count;
  return next;
end;
$$;
revoke all on function public.cleanup_expired_rate_limits_and_events(interval,interval) from public, anon, authenticated;
grant execute on function public.cleanup_expired_rate_limits_and_events(interval,interval) to service_role;
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('lok-operational-retention', '17 3 * * *',
  $job$select * from public.cleanup_expired_rate_limits_and_events();$job$);
