import test from 'node:test';
import assert from 'node:assert/strict';
import { accountPasskeyError, browserSupportsAccountPasskeys } from '../src/lib/supabase/accountPasskeys';

test('passkey errors give safe, actionable fallbacks without exposing upstream details', () => {
  assert.match(accountPasskeyError({ code: 'passkey_disabled' }, 'sign-in'), /Google or GitHub/);
  assert.match(accountPasskeyError({ code: 'webauthn_credential_exists' }, 'register'), /already registered/);
  assert.match(accountPasskeyError({ code: 'webauthn_challenge_expired' }, 'sign-in'), /expired/);
  assert.match(accountPasskeyError({ code: 'mfa_required' }, 'manage'), /two-factor/);
  assert.match(accountPasskeyError({ code: 'session_revoked' }, 'manage'), /Sign in again/);
  assert.match(accountPasskeyError({ cause: {name:'NotAllowedError'} }, 'sign-in'), /cancelled/);
  assert.doesNotMatch(accountPasskeyError(new Error('secret raw backend details'), 'manage'), /secret|backend/);
  assert.equal(browserSupportsAccountPasskeys(), false);
});
