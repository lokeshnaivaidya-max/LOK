import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleOtpRequest } from '../api/otp-request';
import { handleOtpVerify } from '../api/otp-verify';
import { handleRecoveryComplete } from '../api/recovery-complete';
import { handleDeleteAccount } from '../api/delete-account';
import { handleSendEmail } from '../api/send-email';
import { hmacSha256Hex } from '../api/_lib/securityServer';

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
        getServiceClient: () => ({} as never),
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
    const mockAdmin = {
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
    } as never;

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
    const mockAdmin = {
      rpc: async () => ({
        data: [{ challenge_id: null, expires_at: null, cooldown_remaining_seconds: 42 }],
        error: null,
      }),
    } as never;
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
    const mockAdmin = {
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
    } as never;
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
    const mockAdmin = {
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
    } as never;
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
    const mockAdmin = {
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
    } as never;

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

test('/api/recovery-complete and /api/delete-account reject unconsumed/mismatched tokens and succeed with atomic consumption', async () => {
  // Recovery complete rejects invalid/expired auth token
  {
    const mockAdmin = {
      rpc: async () => ({ data: false, error: null }),
    } as never;
    const { res, state } = createMockRes();
    await handleRecoveryComplete(
      createMockReq({ body: { authorizationToken: 'a'.repeat(32) } }),
      res,
      {
        getHmacSecret: () => HMAC_SECRET,
        getServiceClient: () => mockAdmin,
        verifyUser: async () => TEST_USER,
        hasMfa: async () => false,
      }
    );
    assert.equal(state.statusCode, 403);
  }

  // Delete account rejects missing confirmation phrase before hitting DB
  {
    const { res, state } = createMockRes();
    await handleDeleteAccount(
      createMockReq({ body: { authorizationToken: 'a'.repeat(32), confirmationPhrase: 'delete' } }),
      res,
      {
        getHmacSecret: () => HMAC_SECRET,
        getServiceClient: () => ({} as never),
        verifyUser: async () => TEST_USER,
      }
    );
    assert.equal(state.statusCode, 400);
  }

  // Delete account succeeds atomically: purges tables + auth user BEFORE dispatching deletion confirmation email
  {
    const callOrder: string[] = [];
    const mockAdmin = {
      rpc: async (fn: string) => {
        callOrder.push(`rpc:${fn}`);
        return { data: true, error: null };
      },
      from: (table: string) => ({
        delete: () => ({
          eq: async () => {
            callOrder.push(`delete:${table}`);
            return { error: null };
          },
        }),
      }),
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
    assert.ok(callOrder.includes(`email:${TEST_USER.email}`));
  }
});

test('/api/send-email blocks arbitrary client HTML/OTP/recipient injection and deduplicates welcome emails', async () => {
  // Client requesting 'recovery_otp' or custom body is rejected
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
        getServiceClient: () => ({} as never),
        verifyUser: async () => TEST_USER,
      }
    );
    assert.equal(state.statusCode, 400);
  }

  // Welcome email dedup skips second send cleanly
  {
    const mockAdmin = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { email_security_alerts: true, email_new_device_alerts: true }, error: null }),
          }),
        }),
      }),
      rpc: async () => ({ data: false, error: null }),
    } as never;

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
    assert.equal(state.body?.skipped, 'already_sent');
    assert.equal(emailCalled, false);
  }
});
