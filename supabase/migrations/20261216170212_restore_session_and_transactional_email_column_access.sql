grant select (user_id, session_key_hash, revoked_at) on public.user_sessions to service_role;
grant select (user_id,email_security_alerts,email_new_device_alerts) on public.user_preferences to service_role;
grant select (id,user_id,dedup_key), insert (user_id,template,event_key,dedup_key,status) on public.email_dispatch_log to service_role;
grant select (id), update (invalidated_at) on public.otp_challenges to service_role;
grant insert (event_type,route,ip_hash,user_id_hash,detail) on public.operational_security_events to service_role;
do $$ begin
if not (select relrowsecurity from pg_class where oid='public.user_sessions'::regclass) then raise exception 'RLS required'; end if;
end $$;
grant select (id,user_id,session_key_hash,device_type,browser_name,os_name,user_agent_summary,last_active_at,revoked_at,revoked_scope,created_at),
insert (user_id,session_key_hash,device_type,browser_name,os_name,user_agent_summary,last_active_at),
update (last_active_at,device_type,browser_name,os_name,user_agent_summary) on public.user_sessions to authenticated;
