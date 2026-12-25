import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleOtpRequest } from '../api/otp-request';
import { handleOtpVerify } from '../api/otp-verify';
import { handleRecoveryComplete } from '../api/recovery-complete';
import { handleDeleteAccount } from '../api/delete-account';
import { handleSendEmail } from '../api/send-email';
import { handleVaultConfigMutation } from '../api/vault-config';
import { assertSessionNotRevoked, computeSessionBindingHash, hmacSha256Hex, checkUserHasVerifiedMfa, requireMfaAal2IfEnrolled } from '../api/_lib/securityServer';

function createMockRes() {
  const state: {
    statusCode: number;
    headers: Record<string, string>;
    body: Record<string, unknown> | null;
  } = { statusCode: 200, headers: {}, body: null };

  const res = {
    setHeader(name: string, val: string) {
      state.headers[name.toLowerCase()] = val;
      return res;
    },
    status(code: number) {
      state.statusCode = code;
      return res;
    },
    json(payload: Record<string, unknown>) {
      state.body = payload;
      return res;
    },
  } as unknown as VercelResponse;

  return { res, state };
}

function createMockReq(opts: {
  method?: string;
  origin?: string;
  body?: unknown;
  headers?: Record<string, string>;
}): VercelRequest {
  return {
    method: opts.method ?? 'POST',
    headers: {
      origin: opts.origin ?? 'https://lok-snowy.vercel.app',
      'content-type': 'application/json',
      authorization: 'Bearer mock-jwt',
      ...(opts.headers ?? {}),
    },
    body: opts.body,
    socket: { remoteAddress: '127.0.0.1' },
  } as unknown as VercelRequest;
}

function createActiveSessionAdmin(extra: Record<string, unknown> = {}) {
  return {
    from: (table: string) => {
      if (table === 'user_sessions') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { revoked_at: null }, error: null }),
              }),
            }),
          }),
        };
      }
      if (table === 'user_preferences') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { email_security_alerts: true, email_new_device_alerts: true },
                error: null,
              }),
            }),
          }),
        };
      }
      return {};
    },
    ...extra,
    rpc: async (fn: string, args: Record<string, unknown>) => {
      if (fn === 'lok_service_session_is_active') return { data: true, error: null };
      return typeof extra.rpc === 'function' ? extra.rpc(fn, args) : { data: null, error: null };
    },
  } as never;
}

const HMAC_SECRET = 'test-hmac-secret-at-least-32-bytes-long-key';
const TEST_USER = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'alice@example.com',
  emailConfirmed: true,
  name: 'Alice',
  aal: 'aal1' as const,
  sessionId: 'sess-alpha',
  bearerToken: 'mock-jwt',
};

const VALID_RECOVERY_WRAP = {
  authorizationToken: 'a'.repeat(32),
  kdfAlgorithm: 'PBKDF2-SHA256' as const,
  kdfIterations: 600_000,
  kdfSalt: 's'.repeat(24),
  wrappedVek: 'w'.repeat(48),
  wrapIv: 'i'.repeat(16),
  encryptionVersion: 1,
};

test('assertSessionNotRevoked rejects revoked sessions and DB lookup failures cleanly (fail-closed)', async () => {
  const revokedAdmin = { rpc: async () => ({ data: false, error: null }) } as never;
  assert.equal(await assertSessionNotRevoked(revokedAdmin, TEST_USER), false);

  const errorAdmin = { rpc: async () => ({ data: null, error: { message: 'connection failed' } }) } as never;
  assert.equal(await assertSessionNotRevoked(errorAdmin, TEST_USER), false);

  const activeAdmin = createActiveSessionAdmin();
  assert.equal(await assertSessionNotRevoked(activeAdmin, TEST_USER), true);
  assert.equal(await assertSessionNotRevoked(activeAdmin, { ...TEST_USER, sessionId: null }), false);
  assert.equal(await assertSessionNotRevoked({ rpc: async () => ({ data: null, error: null }) } as never, TEST_USER), false);
});

test('All protected /api/* routes reject revoked sessions with HTTP 401 session_revoked', async () => {
  const revokedAdmin = { rpc: async () => ({ data: false, error: null }) } as never;

  {
    const { res, state } = createMockRes();
    await handleOtpRequest(
      createMockReq({ body: { purpose: 'vault_recovery' } }),
      res,
      { getHmacSecret: () => HMAC_SECRET, getServiceClient: () => revokedAdmin, verifyUser: async () => TEST_USER }
    );
    assert.equal(state.statusCode, 401);
    assert.equal(state.body?.code, 'session_revoked');
  }

  {
    const { res, state } = createMockRes();
    await handleOtpVerify(
      createMockReq({
        body: {
          challengeId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          purpose: 'vault_recovery',
          code: '123456',
        },
      }),
      res,
      { getHmacSecret: () => HMAC_SECRET, getServiceClient: () => revokedAdmin, verifyUser: async () => TEST_USER }
    );
    assert.equal(state.statusCode, 401);
    assert.equal(state.body?.code, 'session_revoked');
  }

  {
    const { res, state } = createMockRes();
    await handleRecoveryComplete(
      createMockReq({ body: VALID_RECOVERY_WRAP }),
      res,
      { getHmacSecret: () => HMAC_SECRET, getServiceClient: () => revokedAdmin, verifyUser: async () => TEST_USER }
    );
    assert.equal(state.statusCode, 401);
    assert.equal(state.body?.code, 'session_revoked');
  }

  {
    const { res, state } = createMockRes();
    await handleVaultConfigMutation(
      createMockReq({ body: { action: 'recovery_key_revoke' } }),
      res,
      { getServiceClient: () => revokedAdmin, verifyUser: async () => TEST_USER }
    );
    assert.equal(state.statusCode, 401);
    assert.equal(state.body?.code, 'session_revoked');
  }

  {
    const { res, state } = createMockRes();
    await handleDeleteAccount(
      createMockReq({ body: { authorizationToken: 'a'.repeat(32), confirmationPhrase: 'DELETE MY ACCOUNT' } }),
      res,
      { getHmacSecret: () => HMAC_SECRET, getServiceClient: () => revokedAdmin, verifyUser: async () => TEST_USER }
    );
    assert.equal(state.statusCode, 401);
    assert.equal(state.body?.code, 'session_revoked');
  }

  {
    const { res, state } = createMockRes();
    await handleSendEmail(
      createMockReq({ body: { template: 'security_alert', eventKey: 'mfa_enabled' } }),
      res,
      { getServiceClient: () => revokedAdmin, verifyUser: async () => TEST_USER }
    );
    assert.equal(state.statusCode, 401);
    assert.equal(state.body?.code, 'session_revoked');
  }
});

test('/api/otp-request enforces origin, MFA AAL2, 60s cooldown, and HMAC-hashed OTP issuance', async () => {
  // 1. Rejects untrusted origin
  {
    const { res, state } = createMockRes();
    await handleOtpRequest(
      createMockReq({ origin: 'https://evil.example', body: { purpose: 'vault_recovery' } }),
      res
    );
    assert.equal(state.statusCode, 403);
  }

  // 2. Rejects AAL1 session if verified TOTP MFA is enrolled
  {
    const { res, state } = createMockRes();
    await handleOtpRequest(
      createMockReq({ body: { purpose: 'vault_recovery' } }),
      res,
      {
        getHmacSecret: () => HMAC_SECRET,
        getServiceClient: () => createActiveSessionAdmin(),
        verifyUser: async () => TEST_USER,
        hasMfa: async () => true,
      }
    );
    assert.equal(state.statusCode, 403);
    assert.equal(state.body?.code, 'mfa_required');
  }

  // 3. Issues challenge & dispatches email without ever returning OTP in JSON
  let issuedRpcArgs: Record<string, unknown> = {};
  let emailedOtp: string | undefined;
  {
    const mockAdmin = createActiveSessionAdmin({
      rpc: async (fn: string, args: Record<string, unknown>) => {
        if (fn === 'issue_otp_challenge') {
          issuedRpcArgs = args;
          return {
            data: [
              {
                challenge_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
                expires_at: '2026-12-08T09:00:00.000Z',
                cooldown_remaining_seconds: 0,
              },
            ],
            error: null,
          };
        }
        return { data: null, error: null };
      },
    });

    const { res, state } = createMockRes();
    await handleOtpRequest(
      createMockReq({ body: { purpose: 'vault_recovery' } }),
      res,
      {
        getHmacSecret: () => HMAC_SECRET,
        getServiceClient: () => mockAdmin,
        verifyUser: async () => ({ ...TEST_USER, aal: 'aal2' }),
        hasMfa: async () => true,
        rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
        generateOtp: () => '482910',
        dispatchEmail: async (payload) => {
          emailedOtp = payload.otpCode;
          return { messageId: '<msg-1>' };
        },
      }
    );

    assert.equal(state.statusCode, 200);
    assert.equal(emailedOtp, '482910');
    assert.equal(state.body?.challengeId, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    assert.equal('otpCode' in (state.body ?? {}), false);
    assert.notEqual(issuedRpcArgs?.p_otp_hmac, '482910');
    assert.equal(
      issuedRpcArgs?.p_otp_hmac,
      hmacSha256Hex(HMAC_SECRET, `${TEST_USER.id}:vault_recovery:482910`)
    );
  }

  // 4. Enforces cooldown 429 when DB reports cooldown_remaining_seconds > 0
  {
    const mockAdmin = createActiveSessionAdmin({
      rpc: async () => ({
        data: [{ challenge_id: null, expires_at: null, cooldown_remaining_seconds: 42 }],
        error: null,
      }),
    });
    const { res, state } = createMockRes();
    await handleOtpRequest(
      createMockReq({ body: { purpose: 'vault_recovery' } }),
      res,
      {
        getHmacSecret: () => HMAC_SECRET,
        getServiceClient: () => mockAdmin,
        verifyUser: async () => TEST_USER,
        hasMfa: async () => false,
        rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
      }
    );
    assert.equal(state.statusCode, 429);
    assert.equal(state.headers['retry-after'], '42');
  }
});

test('/api/otp-verify validates single-use consumption, max attempt lockout, and purpose isolation', async () => {
  const challengeId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

  // Wrong code -> increments attempts, returns remainingAttempts
  {
    const mockAdmin = createActiveSessionAdmin({
      rpc: async () => ({
        data: [
          {
            verified: false,
            error_code: 'invalid_code',
            remaining_attempts: 3,
            auth_expires_at: null,
          },
        ],
        error: null,
      }),
    });
    const { res, state } = createMockRes();
    await handleOtpVerify(
      createMockReq({ body: { challengeId, purpose: 'vault_recovery', code: '000000' } }),
      res,
      {
        getHmacSecret: () => HMAC_SECRET,
        getServiceClient: () => mockAdmin,
        verifyUser: async () => TEST_USER,
        hasMfa: async () => false,
        rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
      }
    );
    assert.equal(state.statusCode, 400);
    assert.equal(state.body?.remainingAttempts, 3);
  }

  // Max attempts exceeded -> HTTP 429
  {
    const mockAdmin = createActiveSessionAdmin({
      rpc: async () => ({
        data: [
          {
            verified: false,
            error_code: 'max_attempts_exceeded',
            remaining_attempts: 0,
            auth_expires_at: null,
          },
        ],
        error: null,
      }),
    });
    const { res, state } = createMockRes();
    await handleOtpVerify(
      createMockReq({ body: { challengeId, purpose: 'vault_recovery', code: '111111' } }),
      res,
      {
        getHmacSecret: () => HMAC_SECRET,
        getServiceClient: () => mockAdmin,
        verifyUser: async () => TEST_USER,
        hasMfa: async () => false,
        rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
      }
    );
    assert.equal(state.statusCode, 429);
  }

  // Valid code returns single-use authorization token and stores only its HMAC
  {
    let passedAuthTokenHmac: string | undefined;
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const mockAdmin = createActiveSessionAdmin({
      rpc: async (_fn: string, args: Record<string, unknown>) => {
        passedAuthTokenHmac = String(args.p_auth_token_hmac);
        return {
          data: [
            {
              verified: true,
              error_code: null,
              remaining_attempts: 5,
              auth_expires_at: '2026-12-08T09:10:00.000Z',
            },
          ],
          error: null,
        };
      },
    });

    const { res, state } = createMockRes();
    await handleOtpVerify(
      createMockReq({ body: { challengeId, purpose: 'vault_recovery', code: '482910' } }),
      res,
      {
        getHmacSecret: () => HMAC_SECRET,
        getServiceClient: () => mockAdmin,
        verifyUser: async () => TEST_USER,
        hasMfa: async () => false,
        rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
        generateAuthToken: () => rawToken,
      }
    );
    assert.equal(state.statusCode, 200);
    assert.equal(state.body?.authorizationToken, rawToken);
    assert.equal(passedAuthTokenHmac, hmacSha256Hex(HMAC_SECRET, rawToken));
  }
});

test('/api/recovery-complete is atomic, rejects failed/expired/conflicting recovery without emailing, and succeeds cleanly', async () => {
  // 1. Missing re-wrapped vault key fields -> HTTP 400
  {
    const { res, state } = createMockRes();
    await handleRecoveryComplete(
      createMockReq({ body: { authorizationToken: 'a'.repeat(32) } }),
      res,
      {
        getHmacSecret: () => HMAC_SECRET,
        getServiceClient: () => createActiveSessionAdmin(),
        verifyUser: async () => TEST_USER,
      }
    );
    assert.equal(state.statusCode, 400);
  }

  // 2. Expired or reused token -> HTTP 403 & ZERO email dispatched
  {
    let emailDispatched = false;
    const mockAdmin = createActiveSessionAdmin({
      rpc: async () => ({
        data: [{ ok: false, error_code: 'invalid_authorization', revoked_sessions_count: 0 }],
        error: null,
      }),
    });
    const { res, state } = createMockRes();
    await handleRecoveryComplete(
      createMockReq({ body: VALID_RECOVERY_WRAP }),
      res,
      {
        getHmacSecret: () => HMAC_SECRET,
        getServiceClient: () => mockAdmin,
        verifyUser: async () => TEST_USER,
        hasMfa: async () => false,
        rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
        dispatchEmail: async () => {
          emailDispatched = true;
          return { messageId: '<never>' };
        },
      }
    );
    assert.equal(state.statusCode, 403);
    assert.equal(state.body?.code, 'invalid_authorization');
    assert.equal(emailDispatched, false);
  }

  // 3. Concurrent config conflict -> HTTP 409 & ZERO email dispatched
  {
    let emailDispatched = false;
    const mockAdmin = createActiveSessionAdmin({
      rpc: async () => ({
        data: [{ ok: false, error_code: 'vault_config_conflict', revoked_sessions_count: 0 }],
        error: null,
      }),
    });
    const { res, state } = createMockRes();
    await handleRecoveryComplete(
      createMockReq({ body: { ...VALID_RECOVERY_WRAP, expectedUpdatedAt: '2026-01-01T00:00:00Z' } }),
      res,
      {
        getHmacSecret: () => HMAC_SECRET,
        getServiceClient: () => mockAdmin,
        verifyUser: async () => TEST_USER,
        hasMfa: async () => false,
        rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
        dispatchEmail: async () => {
          emailDispatched = true;
          return { messageId: '<never>' };
        },
      }
    );
    assert.equal(state.statusCode, 409);
    assert.equal(state.body?.code, 'vault_config_conflict');
    assert.equal(emailDispatched, false);
  }

  // 4. Successful atomic recovery returns authoritative VaultConfigRecord, tracks accurate revokedCount, and dispatches security alert
  {
    let rpcName = '';
    let rpcArgs: Record<string, unknown> = {};
    let emailedAction = '';
    let upstreamScope = '';

    const mockAdmin = createActiveSessionAdmin({
      rpc: async (fn: string, args: Record<string, unknown>) => {
        rpcName = fn;
        rpcArgs = args;
        return {
          data: [
            {
              ok: true,
              error_code: 'ok',
              revoked_sessions_count: 2,
              config_id: 'cfg-1',
              config_user_id: TEST_USER.id,
              config_kdf_algorithm: 'PBKDF2-SHA256',
              config_kdf_iterations: 600_000,
              config_kdf_salt: VALID_RECOVERY_WRAP.kdfSalt,
              config_wrapped_vek: VALID_RECOVERY_WRAP.wrappedVek,
              config_wrap_iv: VALID_RECOVERY_WRAP.wrapIv,
              config_encryption_version: 1,
              config_recovery_wrapped_vek: 'rwv'.repeat(12),
              config_recovery_wrap_iv: 'riv'.repeat(6),
              config_recovery_kdf_salt: 'rks'.repeat(8),
              config_recovery_key_fingerprint: 'AA:BB:CC:DD:EE:FF',
              config_recovery_key_version: 1,
              config_recovery_enabled_at: '2026-01-01T00:00:00.000Z',
              config_recovery_rotated_at: null,
              config_created_at: '2026-01-01T00:00:00.000Z',
              config_updated_at: '2026-12-08T08:40:00.000Z',
            },
          ],
          error: null,
        };
      },
      auth: {
        admin: {
          signOut: async (_token: string, scope: string) => {
            upstreamScope = scope;
            return { error: null };
          },
        },
      },
    });

    const { res, state } = createMockRes();
    await handleRecoveryComplete(
      createMockReq({ body: VALID_RECOVERY_WRAP }),
      res,
      {
        getHmacSecret: () => HMAC_SECRET,
        getServiceClient: () => mockAdmin,
        verifyUser: async () => TEST_USER,
        hasMfa: async () => false,
        rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
        dispatchEmail: async (p) => {
          emailedAction = p.alertAction || '';
          return { messageId: '<rec-ok>' };
        },
      }
    );

    assert.equal(state.statusCode, 200);
    assert.equal(rpcName, 'complete_vault_recovery_atomic');
    assert.equal(rpcArgs.p_wrapped_vek, VALID_RECOVERY_WRAP.wrappedVek);
    assert.equal(upstreamScope, 'others');
    assert.equal(state.body?.otherSessionsRevoked, true);
    assert.equal(state.body?.otherSessionsRevokedCount, 2);
    assert.equal((state.body?.config as Record<string, unknown>)?.id, 'cfg-1');
    assert.ok(emailedAction.includes('recovered'));
  }
});

test('/api/vault-config enforces MFA, atomic RPC mutations, conflict detection, and vault_reset notifications', async () => {
  const authorizationToken = 'a'.repeat(43);
  const verifyFresh = (args: Record<string, unknown>, purpose: string) => {
    assert.equal(args.p_user_id, TEST_USER.id);
    assert.equal(args.p_purpose, purpose);
    assert.equal(args.p_token_hmac, hmacSha256Hex(HMAC_SECRET, authorizationToken));
    assert.equal(args.p_session_binding_hash, computeSessionBindingHash(TEST_USER));
    return { data: true, error: null };
  };
  // Passphrase rotation calls update_vault_config_server and emails only on commit
  let emailedCount = 0;
  const mockAdmin = createActiveSessionAdmin({
    rpc: async (fn: string, args: Record<string, unknown>) => {
      if (fn === 'consume_action_authorization') return verifyFresh(args, 'passphrase_rotate');
      assert.equal(fn, 'update_vault_config_server');
      assert.equal(args.p_action, 'passphrase_rotate');
      return {
        data: [
          {
            ok: true,
            error_code: 'ok',
            recorded_event_type: 'passphrase_rotated',
            config_id: 'cfg-1',
            config_user_id: TEST_USER.id,
            config_kdf_algorithm: 'PBKDF2-SHA256',
            config_kdf_iterations: 600_000,
            config_kdf_salt: VALID_RECOVERY_WRAP.kdfSalt,
            config_wrapped_vek: VALID_RECOVERY_WRAP.wrappedVek,
            config_wrap_iv: VALID_RECOVERY_WRAP.wrapIv,
            config_encryption_version: 1,
            config_recovery_wrapped_vek: null,
            config_recovery_wrap_iv: null,
            config_recovery_kdf_salt: null,
            config_recovery_key_fingerprint: null,
            config_recovery_key_version: 0,
            config_recovery_enabled_at: null,
            config_recovery_rotated_at: null,
            config_created_at: '2026-01-01T00:00:00.000Z',
            config_updated_at: '2026-12-08T08:41:00.000Z',
          },
        ],
        error: null,
      };
    },
  });

  const { res, state } = createMockRes();
  await handleVaultConfigMutation(
    createMockReq({
      body: {
        action: 'passphrase_rotate', authorizationToken,
        kdfAlgorithm: 'PBKDF2-SHA256',
        kdfIterations: 600_000,
        kdfSalt: VALID_RECOVERY_WRAP.kdfSalt,
        wrappedVek: VALID_RECOVERY_WRAP.wrappedVek,
        wrapIv: VALID_RECOVERY_WRAP.wrapIv,
        encryptionVersion: 1,
      },
    }),
    res,
    {
      getServiceClient: () => mockAdmin,
      getHmacSecret: () => HMAC_SECRET,
      verifyUser: async () => TEST_USER,
      hasMfa: async () => false,
      rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
      dispatchEmail: async () => {
        emailedCount += 1;
        return { messageId: '<rot-1>' };
      },
    }
  );
  assert.equal(state.statusCode, 200);
  assert.equal(emailedCount, 1);

  // Vault reset calls reset_user_vault_atomic and dispatches vault_reset notice
  let resetNoticeHeading = '';
  const resetAdmin = createActiveSessionAdmin({
    rpc: async (fn: string, args: Record<string, unknown>) => {
      if (fn === 'consume_action_authorization') return verifyFresh(args, 'vault_reset');
      assert.equal(fn, 'reset_user_vault_atomic');
      assert.equal(args.p_user_id, TEST_USER.id);
      return { data: true, error: null };
    },
  });
  const resetRes = createMockRes();
  await handleVaultConfigMutation(
    createMockReq({ body: { action: 'vault_reset', confirmationPhrase: 'RESET MY VAULT', authorizationToken } }),
    resetRes.res,
    {
      getServiceClient: () => resetAdmin,
      getHmacSecret: () => HMAC_SECRET,
      verifyUser: async () => TEST_USER,
      hasMfa: async () => false,
      rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
      dispatchEmail: async (p) => {
        resetNoticeHeading = p.noticeHeading || '';
        return { messageId: '<rst-1>' };
      },
    }
  );
  assert.equal(resetRes.state.statusCode, 200);
  assert.equal(resetRes.state.body?.vaultReset, true);
  assert.ok(resetNoticeHeading.includes('reset'));
});

test('vault mutation fails closed without a fresh purpose-bound authorization', async () => {
  let mutations = 0;
  const admin = createActiveSessionAdmin({
    rpc: async (fn: string, args: Record<string, unknown>) => {
      if (fn === 'consume_action_authorization') {
        assert.equal(args.p_purpose, 'vault_reset');
        return { data: false, error: null };
      }
      mutations++;
      return { data: true, error: null };
    },
  });
  const deps = {
    getServiceClient: () => admin,
    getHmacSecret: () => HMAC_SECRET,
    verifyUser: async () => TEST_USER,
    hasMfa: async () => false,
    rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
  };
  for (const [authorizationToken, expected] of [[undefined, 400], ['a'.repeat(43), 403]] as const) {
    const { res, state } = createMockRes();
    await handleVaultConfigMutation(createMockReq({ body: { action: 'vault_reset', confirmationPhrase: 'RESET MY VAULT', authorizationToken } }), res, deps);
    assert.equal(state.statusCode, expected);
  }
  assert.equal(mutations, 0);
});

test('/api/delete-account rejects missing phrase and purges tables + auth user before email', async () => {
  // Delete account rejects missing confirmation phrase before hitting DB
  {
    const { res, state } = createMockRes();
    await handleDeleteAccount(
      createMockReq({ body: { authorizationToken: 'a'.repeat(32), confirmationPhrase: 'delete' } }),
      res,
      {
        getHmacSecret: () => HMAC_SECRET,
        getServiceClient: () => createActiveSessionAdmin(),
        verifyUser: async () => TEST_USER,
      }
    );
    assert.equal(state.statusCode, 400);
  }

  // Auth hard delete cascades atomically before dispatching confirmation email
  {
    const callOrder: string[] = [];
    const mockAdmin = {
      rpc: async (fn: string) => {
        callOrder.push(`rpc:${fn}`);
        return { data: true, error: null };
      },
      from: () => { throw new Error('Direct app table deletion must not be used'); },
      auth: {
        admin: {
          deleteUser: async (uid: string) => {
            callOrder.push(`auth.deleteUser:${uid}`);
            return { error: null };
          },
        },
      },
    } as never;

    const { res, state } = createMockRes();
    await handleDeleteAccount(
      createMockReq({
        body: { authorizationToken: 'b'.repeat(32), confirmationPhrase: 'DELETE MY ACCOUNT' },
      }),
      res,
      {
        getHmacSecret: () => HMAC_SECRET,
        getServiceClient: () => mockAdmin,
        verifyUser: async () => TEST_USER,
        hasMfa: async () => false,
        rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
        dispatchEmail: async (p) => {
          callOrder.push(`email:${p.recipientEmail}`);
          return { messageId: '<del-1>' };
        },
      }
    );

    assert.equal(state.statusCode, 200);
    assert.equal(state.body?.accountDeleted, true);
    assert.ok(callOrder.includes(`auth.deleteUser:${TEST_USER.id}`));
    assert.ok(callOrder.indexOf(`auth.deleteUser:${TEST_USER.id}`) < callOrder.indexOf(`email:${TEST_USER.email}`));
  }
});

test('/api/send-email blocks arbitrary client HTML/OTP/recipient injection and enforces atomic welcome email delivery rules', async () => {
  // 1. Client requesting 'recovery_otp' or custom body is rejected
  {
    const { res, state } = createMockRes();
    await handleSendEmail(
      createMockReq({
        body: {
          template: 'recovery_otp',
          to: 'victim@example.com',
          otpCode: '123456',
          noticeBody: 'Injected text',
        },
      }),
      res,
      {
        getServiceClient: () => createActiveSessionAdmin(),
        verifyUser: async () => TEST_USER,
      }
    );
    assert.equal(state.statusCode, 400);
  }

  // 2. Unconfirmed email account is rejected with 403 before touching SMTP
  {
    const { res, state } = createMockRes();
    let emailCalled = false;
    await handleSendEmail(
      createMockReq({ body: { template: 'welcome' } }),
      res,
      {
        getServiceClient: () => createActiveSessionAdmin(),
        verifyUser: async () => ({ ...TEST_USER, emailConfirmed: false }),
        dispatchEmail: async () => {
          emailCalled = true;
          return { messageId: '<never>' };
        },
      }
    );
    assert.equal(state.statusCode, 403);
    assert.equal(emailCalled, false);
  }

  // 3. Duplicate / concurrent / pre-existing welcome email skips without dispatching
  for (const skipReason of ['sent', 'in_progress', 'skipped_existing', 'ambiguous', 'max_attempts_reached']) {
    const mockAdmin = createActiveSessionAdmin({
      rpc: async (fn: string) => {
        assert.equal(fn, 'claim_welcome_email_delivery');
        return { data: [{ should_send: false, reason: skipReason, attempts: 1 }], error: null };
      },
    });

    const { res, state } = createMockRes();
    let emailCalled = false;
    await handleSendEmail(
      createMockReq({ body: { template: 'welcome' } }),
      res,
      {
        getServiceClient: () => mockAdmin,
        verifyUser: async () => TEST_USER,
        rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
        dispatchEmail: async () => {
          emailCalled = true;
          return { messageId: '<never>' };
        },
      }
    );
    assert.equal(state.statusCode, 200);
    assert.equal(state.body?.skipped, skipReason === 'sent' ? 'already_sent' : skipReason);
    assert.equal(emailCalled, false);
  }

  // 4. First verified account claim sends once and finalizes as 'sent' (never uses caller-supplied email address)
  {
    const rpcCalls: Array<{ fn: string; args: Record<string, unknown> }> = [];
    const mockAdmin = createActiveSessionAdmin({
      rpc: async (fn: string, args: Record<string, unknown>) => {
        rpcCalls.push({ fn, args });
        if (fn === 'lok_service_session_is_active') return { data: true, error: null };
        if (fn === 'claim_welcome_email_delivery') {
          return { data: [{ should_send: true, reason: 'claimed', attempts: 1 }], error: null };
        }
        return { data: null, error: null };
      },
    });

    let sentTo = '';
    const { res, state } = createMockRes();
    await handleSendEmail(
      createMockReq({ body: { template: 'welcome', to: 'attacker@evil.example' } }),
      res,
      {
        getServiceClient: () => mockAdmin,
        verifyUser: async () => TEST_USER,
        rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
        dispatchEmail: async (payload) => {
          sentTo = payload.recipientEmail;
          return { messageId: '<welcome-123>' };
        },
      }
    );

    assert.equal(state.statusCode, 200);
    assert.equal(state.body?.messageId, '<welcome-123>');
    assert.equal(sentTo, TEST_USER.email);
    assert.equal(rpcCalls[0]?.fn, 'claim_welcome_email_delivery');
    assert.equal(rpcCalls[1]?.fn, 'finalize_welcome_email_delivery');
    assert.equal(rpcCalls[1]?.args.p_outcome, 'sent');
    assert.equal(rpcCalls[1]?.args.p_message_id, '<welcome-123>');
  }

  // 5. Transient pre-send SMTP error retries boundedly once and succeeds cleanly
  {
    let sendTries = 0;
    const finalizedOutcomes: string[] = [];
    const mockAdmin = createActiveSessionAdmin({
      rpc: async (fn: string, args: Record<string, unknown>) => {
        if (fn === 'lok_service_session_is_active') return { data: true, error: null };
        if (fn === 'claim_welcome_email_delivery') {
          return { data: [{ should_send: true, reason: 'claimed', attempts: 1 }], error: null };
        }
        if (fn === 'finalize_welcome_email_delivery') {
          finalizedOutcomes.push(String(args.p_outcome));
        }
        return { data: null, error: null };
      },
    });

    const { res, state } = createMockRes();
    await handleSendEmail(
      createMockReq({ body: { template: 'welcome' } }),
      res,
      {
        getServiceClient: () => mockAdmin,
        verifyUser: async () => TEST_USER,
        rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
        retryDelayMs: 0,
        dispatchEmail: async () => {
          sendTries += 1;
          if (sendTries === 1) {
            throw Object.assign(new Error('Temporary connection refused'), {
              code: 'ECONNREFUSED',
              command: 'CONN',
            });
          }
          return { messageId: '<welcome-retry-ok>' };
        },
      }
    );

    assert.equal(sendTries, 2);
    assert.equal(state.statusCode, 200);
    assert.deepEqual(finalizedOutcomes, ['sent']);
  }

  // 6. Ambiguous post-DATA SMTP drop does NOT auto-retry, marks 'ambiguous', and hides raw SMTP details
  {
    let sendTries = 0;
    let finalizeArgs: Record<string, unknown> = {};
    const opEvents: Array<Record<string, unknown>> = [];
    const mockAdmin = {
      from: (table: string) => {
        if (table === 'user_sessions') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({ data: { revoked_at: null }, error: null }),
                }),
              }),
            }),
          };
        }
        if (table === 'user_preferences') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { email_security_alerts: true, email_new_device_alerts: true },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'operational_security_events') {
          return {
            insert: async (row: Record<string, unknown>) => {
              opEvents.push(row);
              return { error: null };
            },
          };
        }
        return { insert: async () => ({ error: null }) };
      },
      rpc: async (fn: string, args: Record<string, unknown>) => {
        if (fn === 'lok_service_session_is_active') return { data: true, error: null };
        if (fn === 'claim_welcome_email_delivery') {
          return { data: [{ should_send: true, reason: 'claimed', attempts: 1 }], error: null };
        }
        if (fn === 'finalize_welcome_email_delivery') {
          finalizeArgs = args;
        }
        return { data: null, error: null };
      },
    } as never;

    const { res, state } = createMockRes();
    await handleSendEmail(
      createMockReq({ body: { template: 'welcome' } }),
      res,
      {
        getServiceClient: () => mockAdmin,
        verifyUser: async () => TEST_USER,
        rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
        retryDelayMs: 0,
        dispatchEmail: async () => {
          sendTries += 1;
          throw Object.assign(new Error('Raw secret SMTP server timeout details'), {
            code: 'ECONNRESET',
            command: 'DATA',
          });
        },
      }
    );

    assert.equal(sendTries, 1);
    assert.equal(state.statusCode, 500);
    assert.equal(String(state.body?.error).includes('Raw secret SMTP'), false);
    assert.equal(finalizeArgs.p_outcome, 'ambiguous');
    assert.equal(opEvents.some((e) => e.event_type === 'welcome_email_ambiguous'), true);
  }
});


test('new-device mail skips first registration, remembers returning browsers, and atomically claims genuinely new browsers', async () => {
  const firstHash = computeSessionBindingHash(TEST_USER);
  const claims = new Map<string, Record<string, unknown>>();
  let disabled = false;
  let dispatches = 0;
  let deliveryError: Error | null = null;
  let pauseSend: Promise<void> | undefined;
  const admin = {
    from: (table: string) => {
      if (table === 'user_sessions') return {
        select: () => ({ eq: () => ({
          order: () => ({ order: () => ({ limit: () => ({
            maybeSingle: async () => ({ data: { session_key_hash: firstHash }, error: null }),
          }) }) }),
        }) }),
      };
      if (table === 'user_preferences') return {
        select: () => ({ eq: () => ({
          maybeSingle: async () => ({data: {email_new_device_alerts: !disabled}, error: null}),
        }) }),
      };
      assert.equal(table, 'email_dispatch_log');
      return {
        insert: async (row: Record<string, unknown>) => {
          const key = String(row.dedup_key);
          if (claims.has(key)) return {error: {code: '23505'}};
          claims.set(key, {...row});
          return {error: null};
        },
        select: () => ({eq: () => ({eq: (_field: string, key: string) => ({
          maybeSingle: async () => ({data: claims.get(key) ?? null, error: null}),
        })})}),
        update: (patch: Record<string, unknown>) => ({
          eq: () => ({eq: async (_field: string, key: string) => {
            const row = claims.get(key);
            assert.ok(row);
            Object.assign(row, patch);
            if (patch.dedup_key === null) claims.delete(key);
            return {error: null};
          }}),
        }),
      };
    },
  } as never;
  const browser = (c: string) => 'newdev:v2:' + c.repeat(64);
  const invoke = async (key: string, sessionId = TEST_USER.sessionId) => {
    const {res, state} = createMockRes();
    await handleSendEmail(createMockReq({body: {template: 'new_device', dedupKey: key}}), res, {
      getServiceClient: () => admin,
      verifyUser: async () => ({...TEST_USER, sessionId}),
      checkSessionActive: async () => true,
      rateLimit: async () => ({allowed: true, retryAfterSeconds: 0}),
      dispatchEmail: async () => {
        dispatches++;
        if (pauseSend) await pauseSend;
        if (deliveryError) throw deliveryError;
        return {messageId: '<device-alert>'};
      },
    });
    return state;
  };
  const first = await invoke(browser('a'));
  assert.equal(first.statusCode, 200);
  assert.equal(first.body?.skipped, 'first_device');
  assert.equal(dispatches, 0);
  assert.equal((await invoke(browser('a'), 'return-1')).body?.skipped, 'deduplicated');
  assert.equal(dispatches, 0);

  let release!: () => void;
  pauseSend = new Promise<void>(resolve => { release = resolve; });
  const one = invoke(browser('b'), 'new-browser');
  const two = invoke(browser('b'), 'new-browser');
  const duplicate = await Promise.race([one, two]);
  assert.equal(duplicate.body?.skipped, 'in_progress');
  release();
  const results = await Promise.all([one, two]);
  assert.equal(results.filter(result => result.body?.messageId === '<device-alert>').length, 1);
  assert.equal(dispatches, 1);
  assert.equal(claims.get(browser('b'))?.status, 'sent');
  assert.equal((await invoke(browser('b'), 'return-2')).body?.skipped, 'deduplicated');
  assert.equal(dispatches, 1);

  disabled = true;
  assert.equal((await invoke(browser('c'), 'disabled-browser')).body?.skipped, 'disabled_by_preference');
  disabled = false;
  assert.equal((await invoke(browser('c'), 'return-3')).body?.skipped, 'deduplicated');
  assert.equal(dispatches, 1);

  deliveryError = Object.assign(new Error('Connection reset during DATA'), {code:'ECONNRESET', command:'DATA'});
  assert.equal((await invoke(browser('d'), 'ambiguous-browser')).statusCode, 500);
  assert.equal((await invoke(browser('d'), 'ambiguous-return')).body?.skipped, 'deduplicated');
  assert.equal(dispatches, 2);
  assert.equal(claims.get(browser('d'))?.event_key, 'new_device_ambiguous');

  deliveryError = Object.assign(new Error('SMTP unavailable'), {responseCode:451});
  assert.equal((await invoke(browser('e'), 'failed-browser')).statusCode, 500);
  assert.equal(claims.has(browser('e')), false);
  deliveryError = null;
  assert.equal((await invoke(browser('e'), 'retry-browser')).body?.messageId, '<device-alert>');
  assert.equal(dispatches, 4);
});

test('MFA status outage cannot bypass an enrolled account assurance check', async () => {
  const failing = { auth: { admin: { mfa: { listFactors: async () => ({ data: null, error: { message: 'outage' } }) } } } } as never;
  await assert.rejects(checkUserHasVerifiedMfa(failing, TEST_USER.id), /MFA_STATUS_UNAVAILABLE/);
  const { res, state } = createMockRes();
  assert.equal(await requireMfaAal2IfEnrolled(res, failing, TEST_USER), false);
  assert.equal(state.statusCode, 503);
  assert.equal(state.body?.code, 'mfa_status_unavailable');
  assert.equal(await requireMfaAal2IfEnrolled(res, failing, { ...TEST_USER, aal: 'aal2' }), true);
});
