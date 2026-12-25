import test from 'node:test';
import assert from 'node:assert/strict';
import type { Session } from '@supabase/supabase-js';
import { getNotificationBrowserId, browserNotificationDedupKey } from '../src/lib/security/browserNotification';
import { maybeDispatchBrowserNotification } from '../src/lib/supabase/sessionManager';
import { buildRecoveryKitText, buildPrintableRecoveryKitHtml, extractRecoveryKeyFromKit, generatePersonalRecoveryKey } from '../src/lib/crypto/recoveryKey';
import { renderLokEmailTemplate } from '../src/lib/email/templates';

test('browser notification ID is stable across sign-ins and account scoped', async () => {
  const map = new Map<string,string>();
  const storage = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string,v:string) => { map.set(k,v); } };
  const one = getNotificationBrowserId(storage);
  assert.equal(one, getNotificationBrowserId(storage));
  assert.equal(await browserNotificationDedupKey('user1', one), await browserNotificationDedupKey('user1', one));
  assert.notEqual(await browserNotificationDedupKey('user1', one), await browserNotificationDedupKey('user2', one));
  map.clear();
  assert.notEqual(one, getNotificationBrowserId(storage));
});

test('first-device skip is remembered across fresh OAuth sessions and scoped to the browser/account', async () => {
  const values = new Map<string, string>();
  const originalWindow = globalThis.window;
  const originalFetch = globalThis.fetch;
  const notifications: string[] = [];
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: {
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string,v:string) => values.set(k,v),
  }}});
  globalThis.fetch = (async (_url, init) => {
    notifications.push(JSON.parse(String(init?.body)).dedupKey);
    return new Response(JSON.stringify({ ok:true, skipped: notifications.length <= 2 ? 'first_device' : undefined, messageId: notifications.length > 2 ? 'test-message' : undefined }), {status: 200});
  }) as typeof fetch;
  try {
    const session = (userId: string, token: string) => ({user:{id:userId},access_token:token}) as Session;
    await maybeDispatchBrowserNotification(session('user1','token-a'),'Chrome','session-a');
    await maybeDispatchBrowserNotification(session('user1','token-b'),'Chrome','session-b');
    assert.equal(notifications.length, 1);
    await maybeDispatchBrowserNotification(session('user2','token-c'),'Chrome','session-c');
    assert.equal(notifications.length, 2);
    values.clear();
    await maybeDispatchBrowserNotification(session('user1','token-d'),'Chrome','session-d');
    assert.equal(notifications.length, 3);
    assert.notEqual(notifications[0], notifications[2]);
  } finally {
    Object.defineProperty(globalThis, 'window', { configurable: true, value: originalWindow });
    globalThis.fetch = originalFetch;
  }
});

test('new text kits and legacy HTML kits recover the same original key with no HTML execution', () => {
  const recoveryKey = generatePersonalRecoveryKey();
  const opts = { accountEmail:'demo@example.com', accountName:'Demo', recoveryKey, fingerprint:'00:11:22:33:44:55' };
  assert.equal(extractRecoveryKeyFromKit(buildRecoveryKitText(opts)), recoveryKey);
  assert.equal(extractRecoveryKeyFromKit(buildPrintableRecoveryKitHtml(opts)), recoveryKey);
  assert.equal(extractRecoveryKeyFromKit('<script>malicious()</script>' + recoveryKey), recoveryKey);
  assert.throws(() => extractRecoveryKeyFromKit('No key found'));
  assert.throws(() => extractRecoveryKeyFromKit(recoveryKey + '\n' + generatePersonalRecoveryKey()));
});

test('all transactional mail uses the monochrome template and escapes untrusted text', () => {
  for (const template of ['welcome','recovery_otp','new_device','security_alert','account_notice'] as const) {
    const result = renderLokEmailTemplate({template,recipientEmail:'demo@example.com',recipientName:'<script>',otpCode:'123456'});
    assert.match(result.html, /#090909/);
    assert.doesNotMatch(result.html, /#39378b|#8182ee/);
    assert.equal(result.html.toLowerCase().indexOf('<script'), -1);
    assert.match(result.html, /lokvaultsafe@gmail.com/);
    assert.match(result.html, /brand\/logo.png/);
    if (template === 'recovery_otp') assert.match(result.html, /123456/);
  }
});
