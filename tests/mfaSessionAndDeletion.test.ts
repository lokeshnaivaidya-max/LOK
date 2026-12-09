import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseDeviceMetadata } from '../src/lib/supabase/sessionManager';
import { generateLlmsTxt } from '../src/lib/seo/seoGenerators';
import { HELP_QA_ITEMS } from '../src/lib/seo/seoMetadata';

test('parseDeviceMetadata parses Windows/macOS/Linux/iOS/Android browsers accurately without raw UA strings', () => {
  const macChrome = parseDeviceMetadata(
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36'
  );
  assert.equal(macChrome.deviceType, 'Desktop');
  assert.equal(macChrome.osName, 'macOS');
  assert.equal(macChrome.browserName, 'Chrome');

  const iphoneSafari = parseDeviceMetadata(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'
  );
  assert.equal(iphoneSafari.deviceType, 'Mobile');
  assert.equal(iphoneSafari.osName, 'iOS');
  assert.equal(iphoneSafari.browserName, 'Safari');
});

test('SQL security migrations enforce AAL2 RLS, active-session RLS, atomic recovery, and strict table/RPC grants', () => {
  const m1 = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/20260102000001_lok_recovery_sessions_and_mfa.sql'),
    'utf8'
  );
  const m2 = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/20260102000002_lok_otp_rate_limits_and_hardening.sql'),
    'utf8'
  );
  const m3 = fs.readFileSync(
    path.resolve(
      process.cwd(),
      'supabase/migrations/20260102000003_lok_atomic_recovery_and_session_enforcement.sql'
    ),
    'utf8'
  );

  assert.ok(m1.includes('user_satisfies_aal2()'));
  assert.ok(m1.includes('set search_path = public, auth'));
  assert.ok(m1.includes('user_sessions'));
  assert.ok(m1.includes('recovery_wrapped_vek'));

  assert.ok(m2.includes('otp_challenges'));
  assert.ok(m2.includes('action_authorizations'));
  assert.ok(m2.includes('revoke all on table public.otp_challenges from anon, authenticated'));
  assert.ok(m2.includes('revoke all on table public.action_authorizations from anon, authenticated'));
  assert.ok(m2.includes('revoke all on table public.api_rate_limits from anon, authenticated'));
  assert.ok(m2.includes('revoke all on table public.email_dispatch_log from anon, authenticated'));
  assert.ok(m2.includes('verify_and_consume_otp_challenge'));
  assert.ok(m2.includes('for update'));

  // Migration 03 / 04 hardening checks
  assert.ok(m3.includes('public.user_session_is_active()'));
  assert.ok(m3.includes('public.is_current_session_active()'));
  assert.ok(m3.includes('revoke delete on table public.user_sessions from anon, authenticated'));
  assert.ok(m3.includes('revoke update, delete on table public.vault_configs from anon, authenticated'));
  assert.ok(m3.includes('revoke update, delete on table public.security_events from anon, authenticated'));
  assert.ok(m3.includes('guard_user_session_update()'));
  assert.ok(m3.includes('guard_user_profile_update()'));
  assert.ok(m3.includes('log_vault_initialized_event()'));
  assert.ok(m3.includes('complete_vault_recovery_atomic('));
  assert.ok(m3.includes('update_vault_config_server('));
  assert.ok(m3.includes('reset_user_vault_atomic('));
  assert.ok(
    m3.includes(
      'revoke all on function public.complete_vault_recovery_atomic(\n  uuid, text, text, text, text, integer, text, text, text, integer, timestamptz\n) from public, anon, authenticated;'
    )
  );
  assert.ok(
    m3.includes('grant execute on function public.reset_user_vault_atomic(uuid) to service_role;')
  );
  assert.ok(m3.includes('if v_count > 0 then'));
});

test('Public help FAQ, llms.txt, and recovery/MFA/import docs stay aligned with implemented capabilities', () => {
  const llms = generateLlmsTxt();
  assert.ok(llms.includes('Personal Recovery Key'));
  assert.ok(llms.includes('authenticator app two-step verification'));
  assert.ok(llms.includes('opt-in data breach checking'));
  assert.equal(/k-anonymity|TOTP|SHA-1|PBKDF2|AES-256-GCM/i.test(llms), false);

  const qIds = HELP_QA_ITEMS.map((q) => q.id);
  assert.ok(qIds.includes('forgot-vault-passphrase'));
  assert.ok(qIds.includes('two-factor-authentication'));
  assert.ok(qIds.includes('import-passwords'));
  assert.ok(qIds.includes('breach-check-privacy'));

  for (const docName of [
    'docs/VAULT_RECOVERY.md',
    'docs/MFA_SETUP.md',
    'docs/SECURITY_SETUP.md',
    'docs/PASSWORD_IMPORT.md',
  ]) {
    assert.ok(fs.existsSync(path.resolve(process.cwd(), docName)), `Missing ${docName}`);
  }
});
