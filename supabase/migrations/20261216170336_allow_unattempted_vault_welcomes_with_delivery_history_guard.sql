do $$ begin if (select md5(prosrc) from pg_proc where oid='public.claim_welcome_email_delivery(uuid,integer,integer)'::regprocedure) is distinct from '0ddffde87f81f85ee061242a72ef721f' then raise exception 'revision changed';end if;end $$;
CREATE OR REPLACE FUNCTION public.claim_welcome_email_delivery(p_user_id uuid, p_max_attempts integer DEFAULT 3, p_stale_processing_seconds integer DEFAULT 120)
 RETURNS TABLE(should_send boolean, reason text, attempts integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
declare
  v_now timestamptz := timezone('utc', now());
  v_max_attempts integer := greatest(1, least(coalesce(p_max_attempts, 3), 5));
  v_stale_secs integer := greatest(30, coalesce(p_stale_processing_seconds, 120));
  v_row public.welcome_email_deliveries%rowtype;
  v_next_attempts integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('welcome_email:' || p_user_id::text));

  if not exists (select 1 from public.vault_configs vc where vc.user_id = p_user_id) then
    return query select false, 'awaiting_vault'::text, 0;
    return;
  end if;

  -- Honor successful deliveries from before the current tracking table.
  if exists (select 1 from public.email_dispatch_log l
             where l.user_id = p_user_id and l.template = 'welcome' and l.status = 'sent')
     or exists (select 1 from public.user_profiles up
                where up.id = p_user_id and up.welcome_email_sent_at is not null) then
    return query select false, 'sent'::text, 0;
    return;
  end if;

  select *
    into v_row
    from public.welcome_email_deliveries wed
   where wed.user_id = p_user_id
   for update;

  if not found then
    insert into public.welcome_email_deliveries (
      user_id, status, attempts, claimed_at
    ) values (
      p_user_id, 'processing', 1, v_now
    );
    return query select true, 'claimed', 1;
    return;
  end if;

  if v_row.status in ('sent', 'ambiguous') or v_row.sent_at is not null
     or v_row.message_id is not null
     or (v_row.status = 'skipped_existing' and v_row.attempts is distinct from 0) then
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
$function$
;
