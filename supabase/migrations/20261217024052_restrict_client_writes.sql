-- Leave authentication triggers and service permissions intact.
-- Stop if the deployed access model no longer matches the reviewed schema.
do $$
begin
  if (select count(*) from pg_class where relnamespace = 'public'::regnamespace
      and relname in ('user_profiles','user_preferences','vault_items','vault_collections')
      and relrowsecurity) <> 4 then
    raise exception 'Expected RLS on all four tables';
  end if;
end $$;

revoke execute on function public.handle_new_user(), public.log_vault_initialized_event()
  from public, anon, authenticated;
revoke insert, update, delete on public.user_profiles from authenticated;
revoke insert, update on public.vault_items, public.vault_collections, public.user_preferences from authenticated;
-- sync_vault_item runs with caller permissions. Preserve its writes and trash actions.
grant insert (id,user_id,ciphertext,iv,encryption_version,revision,deleted_at),
      update (ciphertext,iv,encryption_version,revision,deleted_at)
  on public.vault_items to authenticated;
-- PostgREST upserts include the key columns. Reject changing their values via trigger.
grant insert (id,user_id,ciphertext,iv,encryption_version,revision,deleted_at),
      update (id,user_id,ciphertext,iv,encryption_version,revision,deleted_at)
  on public.vault_collections to authenticated;
grant insert (user_id,theme,auto_lock_minutes,reveal_duration_seconds,clipboard_clear_seconds,
              password_history_enabled,password_history_limit,email_security_alerts,email_new_device_alerts),
      update (user_id,theme,auto_lock_minutes,reveal_duration_seconds,clipboard_clear_seconds,
              password_history_enabled,password_history_limit,email_security_alerts,email_new_device_alerts)
  on public.user_preferences to authenticated;

create function public.lok_keep_collection_identity() returns trigger
language plpgsql security invoker set search_path = pg_catalog as $$
begin
  if new.id is distinct from old.id or new.user_id is distinct from old.user_id then
    raise exception 'Collection identity cannot change';
  end if;
  return new;
end $$;
revoke execute on function public.lok_keep_collection_identity() from public, anon, authenticated;
create trigger lok_keep_collection_identity before update on public.vault_collections
  for each row execute function public.lok_keep_collection_identity();
