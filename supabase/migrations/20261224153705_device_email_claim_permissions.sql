-- Permit only the server role to order registered sessions and finalize device-email claims.
-- Existing RLS and all anon/authenticated permissions remain unchanged.
GRANT SELECT (created_at, id) ON public.user_sessions TO service_role;
GRANT SELECT (event_key), UPDATE (event_key, status, dedup_key) ON public.email_dispatch_log TO service_role;
