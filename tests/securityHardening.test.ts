import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { hasValidRasterMagicBytes } from '../src/lib/brands/customLogoUpload';
import { MAX_IMPORT_ROWS, parseImportPayload } from '../src/lib/vault/passwordImport';
import {
  getClientIpHash,
  hmacSha256Hex,
  sendRateLimitExceeded,
  validateRequestOrigin,
} from '../api/_lib/securityServer';
import { handleOtpRequest } from '../api/otp-request';
import { handleSendEmail } from '../api/send-email';

test('vercel.json & index.html enforce strict CSP without inline scripts plus COOP and CORP headers', () => {
  const vercelJson = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8')) as {
    headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
  };

  const rootHeaders = vercelJson.headers.find((h) => h.source === '/(.*)')?.headers ?? [];
  const csp = rootHeaders.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
  assert.match(csp, /script-src 'self';/);
  assert.doesNotMatch(csp, /googletagmanager|google-analytics|analytics\.google/);
  assert.match(csp, /frame-src 'none'/);
  assert.equal(/script-src[^;]*'unsafe-inline'/.test(csp), false);
  assert.equal(/script-src[^;]*'unsafe-eval'/.test(csp), false);
  assert.match(csp, /object-src 'none'/);
  assert.equal(rootHeaders.find((h) => h.key === 'Cross-Origin-Opener-Policy')?.value, 'same-origin-allow-popups');
  assert.equal(rootHeaders.find((h) => h.key === 'Cross-Origin-Resource-Policy')?.value, 'same-origin');

  const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  assert.equal(html.includes('<script src="/theme-init.js"></script>'), true);
  // The checked-in document has only external script elements. This is an
  // assertion on a trusted file, not a sanitizer for arbitrary HTML.
  for (const tag of html.matchAll(/<script\b([^>]*)>/gi)) {
    assert.match(tag[1], /\bsrc\s*=\s*"[^"]+"/i);
  }
  assert.equal(fs.existsSync(path.resolve(process.cwd(), 'public/theme-init.js')), true);
});

test('validateRequestOrigin blocks Sec-Fetch-Site cross-site and untrusted Origin or Referer headers', () => {
  const crossSiteReq = {
    headers: { 'sec-fetch-site': 'cross-site', host: 'lok-snowy.vercel.app' },
  } as unknown as VercelRequest;
  assert.equal(validateRequestOrigin(crossSiteReq), false);

  const untrustedRefererReq = {
    headers: { 'sec-fetch-site': 'same-site', referer: 'https://evil.example/phish', host: 'lok-snowy.vercel.app' },
  } as unknown as VercelRequest;
  assert.equal(validateRequestOrigin(untrustedRefererReq), false);

  const trustedOriginReq = {
    headers: { 'sec-fetch-site': 'same-origin', origin: 'https://lok-snowy.vercel.app', host: 'lok-snowy.vercel.app' },
  } as unknown as VercelRequest;
  assert.equal(validateRequestOrigin(trustedOriginReq), true);
});

test('getClientIpHash prioritizes trusted x-vercel-forwarded-for over generic headers and sendRateLimitExceeded sets Retry-After & no-store', () => {
  const secret = 'test-hmac-secret-at-least-32-bytes-long-key';
  const req = {
    headers: {
      'x-vercel-forwarded-for': '203.0.113.10',
      'x-forwarded-for': '198.51.100.99',
    },
    socket: { remoteAddress: '127.0.0.1' },
  } as unknown as VercelRequest;

  assert.equal(getClientIpHash(req, secret), hmacSha256Hex(secret, 'ip:203.0.113.10'));

  const mockState: {
    headers: Record<string, string>;
    statusCode: number;
    body: Record<string, unknown> | null;
  } = { headers: {}, statusCode: 0, body: null };
  const res = {
    setHeader(k: string, v: string) {
      mockState.headers[k.toLowerCase()] = v;
      return res;
    },
    status(c: number) {
      mockState.statusCode = c;
      return res;
    },
    json(b: Record<string, unknown>) {
      mockState.body = b;
      return res;
    },
  } as unknown as VercelResponse;

  sendRateLimitExceeded(res, 120, 'Slow down');
  assert.equal(mockState.statusCode, 429);
  assert.equal(mockState.headers['retry-after'], '120');
  assert.equal(mockState.headers['cache-control'], 'private, no-store, max-age=0');
  assert.equal(mockState.body?.retryAfterSeconds, 120);
});

test('API handlers enforce stricter persistent limits and return Retry-After + no-store on throttling', async () => {
  const mockState: {
    headers: Record<string, string>;
    statusCode: number;
    body: Record<string, unknown> | null;
  } = { headers: {}, statusCode: 0, body: null };
  const res = {
    setHeader(k: string, v: string) {
      mockState.headers[k.toLowerCase()] = v;
      return res;
    },
    status(c: number) {
      mockState.statusCode = c;
      return res;
    },
    json(b: Record<string, unknown>) {
      mockState.body = b;
      return res;
    },
  } as unknown as VercelResponse;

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
      return { insert: async () => ({ error: null }) };
    },
    rpc: async (fn: string) => ({ data: fn === 'lok_service_session_is_active' ? true : [{ allowed: true, retry_after_seconds: 0 }], error: null }),
  } as never;

  const req = {
    method: 'POST',
    headers: {
      origin: 'https://lok-snowy.vercel.app',
      authorization: 'Bearer mock-jwt',
    },
    body: { purpose: 'vault_recovery' },
    socket: { remoteAddress: '127.0.0.1' },
  } as unknown as VercelRequest;

  const observedLimits: Array<{ key: string; win: number; max: number }> = [];
  await handleOtpRequest(req, res, {
    getHmacSecret: () => 'test-hmac-secret-at-least-32-bytes-long-key',
    getServiceClient: () => mockAdmin,
    verifyUser: async () => ({
      id: '11111111-1111-4111-8111-111111111111',
      email: 'alice@example.com',
      emailConfirmed: true,
      aal: 'aal1',
      sessionId: 'sess-1',
      bearerToken: 'mock-jwt',
    }),
    hasMfa: async () => false,
    rateLimit: async (_admin, key, win, max) => {
      observedLimits.push({ key, win, max });
      return { allowed: false, retryAfterSeconds: 77 };
    },
  });

  assert.equal(mockState.statusCode, 429);
  assert.equal(mockState.headers['retry-after'], '77');
  assert.equal(mockState.headers['cache-control'], 'private, no-store, max-age=0');
  assert.equal(mockState.body?.retryAfterSeconds, 77);
  assert.equal(observedLimits.some((l) => l.key.startsWith('otp_req:user:') && l.max === 3 && l.win === 900), true);

  // Invalid internal secret on /api/send-email returns 401 with no-store header
  const emailHeaders: Record<string, string> = {};
  let emailStatus = 0;
  const emailRes = {
    setHeader(k: string, v: string) {
      emailHeaders[k.toLowerCase()] = v;
      return emailRes;
    },
    status(c: number) {
      emailStatus = c;
      return emailRes;
    },
    json() {
      return emailRes;
    },
  } as unknown as VercelResponse;

  await handleSendEmail(
    {
      method: 'POST',
      headers: { 'x-lok-internal-secret': 'wrong-secret' },
      body: {},
      socket: { remoteAddress: '127.0.0.1' },
    } as unknown as VercelRequest,
    emailRes,
    { getServiceClient: () => null }
  );
  assert.equal(emailStatus, 401);
  assert.equal(emailHeaders['cache-control'], 'private, no-store, max-age=0');
});

test('hasValidRasterMagicBytes rejects spoofed SVG/HTML payloads disguised as PNG, JPEG, or WebP', () => {
  const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  const validJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
  const validWebp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
  const spoofedSvg = new TextEncoder().encode('<svg onload=alert(1)>');

  assert.equal(hasValidRasterMagicBytes(validPng, 'image/png'), true);
  assert.equal(hasValidRasterMagicBytes(validJpeg, 'image/jpeg'), true);
  assert.equal(hasValidRasterMagicBytes(validWebp, 'image/webp'), true);
  assert.equal(hasValidRasterMagicBytes(spoofedSvg, 'image/png'), false);
  assert.equal(hasValidRasterMagicBytes(spoofedSvg, 'image/jpeg'), false);
  assert.equal(hasValidRasterMagicBytes(spoofedSvg, 'image/webp'), false);
});

test('passwordImport enforces MAX_IMPORT_ROWS ceiling and ignores __proto__/constructor CSV columns', () => {
  const csvWithPollutedHeader = [
    'name,__proto__,constructor,prototype,url,username,password',
    'GitHub,polluted,polluted2,polluted3,https://github.com,alice,secret-123',
  ].join('\n');

  const parsed = parseImportPayload({
    source: 'generic_csv',
    content: csvWithPollutedHeader,
    existingItems: [],
  });
  assert.equal(parsed.entries.length, 1);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);

  const oversizedRows = ['name,url,username,password'];
  for (let i = 0; i <= MAX_IMPORT_ROWS; i += 1) {
    oversizedRows.push(`Site${i},https://example${i}.com,user${i},pass${i}`);
  }
  assert.throws(
    () => parseImportPayload({ source: 'generic_csv', content: oversizedRows.join('\n'), existingItems: [] }),
    /maximum safety limit/
  );
});

test('SQL migration 20260103000001 isolates operational_security_events to service_role only', () => {
  const sql = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/20260103000001_lok_security_monitoring_and_limits_hardening.sql'),
    'utf8'
  );
  assert.match(sql, /create table if not exists public\.operational_security_events/i);
  assert.match(sql, /alter table public\.operational_security_events enable row level security/i);
  assert.match(sql, /revoke all on table public\.operational_security_events from anon, authenticated/i);
  assert.match(sql, /set search_path = public, pg_temp/i);
});
