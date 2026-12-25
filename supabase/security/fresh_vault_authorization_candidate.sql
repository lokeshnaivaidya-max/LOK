-- Staging-only: expand scoped, one-time authorization purposes. No data rewrite.
begin;
alter table public.otp_challenges drop constraint otp_challenges_purpose_check,
  add constraint otp_challenges_purpose_check check (purpose in
    ('vault_recovery','recovery_key_manage','mfa_manage','account_delete','vault_reset','passphrase_rotate'));
alter table public.action_authorizations drop constraint action_authorizations_purpose_check,
  add constraint action_authorizations_purpose_check check (purpose in
    ('vault_recovery','recovery_key_manage','mfa_manage','account_delete','vault_reset','passphrase_rotate'));
commit;
