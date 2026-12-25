/**
 * Real WebAuthn ceremony against an ephemeral, loopback Supabase Auth stack.
 * Never run against a hosted project. The Chromium virtual authenticator owns
 * disposable keys; no real credential, inbox, or vault is accessed.
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const { LOK_TEST_URL, LOK_TEST_ANON, LOK_TEST_ADMIN, LOK_TEST_CHROME } = process.env;
assert(LOK_TEST_URL && LOK_TEST_ANON && LOK_TEST_ADMIN && LOK_TEST_CHROME, 'Missing isolated test configuration');
const api = new URL(LOK_TEST_URL);
assert.equal(api.hostname, '127.0.0.1', 'Local Auth only');
assert.equal(api.protocol, 'http:', 'Loopback development Auth only');
const targetOrigin = 'http://localhost:4173';
const wrongOrigin = 'http://localhost:4174';
const admin = createClient(api.href, LOK_TEST_ADMIN, {auth: {persistSession: false, autoRefreshToken: false}});
const userIds = [];
const bundle = await readFile(new URL('../node_modules/@supabase/supabase-js/dist/umd/supabase.js', import.meta.url));
const html = '<!doctype html><html><head><meta charset="utf-8"><title>LOK disposable passkey test</title></head><body><script src="/supabase.js"></script></body></html>';
const serve = port => new Promise(resolve => {
  const server = createServer((req, res) => {
    if (req.url === '/supabase.js') {
      res.writeHead(200, {'Content-Type': 'text/javascript', 'Cache-Control': 'no-store'}); res.end(bundle);
    } else {
      res.writeHead(200, {'Content-Type': 'text/html', 'Cache-Control': 'no-store'}); res.end(html);
    }
  });
  server.listen(port, '127.0.0.1', () => resolve(server));
});
const profile = await mkdtemp(join(tmpdir(), 'lok-passkey-test-'));
const servers = [];
let chrome, socket;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const ok = (result, name) => {
  assert(!result.error, name + ': ' + (result.error?.code ?? result.error?.status ?? 'error'));
  return result.data;
};
const synthetic = async () => {
  const credentials = {email: 'lok-passkey-' + randomUUID() + '@example.com', password: randomUUID() + 'Aa1!'};
  const {user} = ok(await admin.auth.admin.createUser({...credentials, email_confirm: true}), 'Create synthetic user');
  userIds.push(user.id);
  return {credentials, userId: user.id};
};
const calls = new Map();
let callId = 0;
const command = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++callId;
  const timeout = setTimeout(() => {calls.delete(id); reject(new Error('Browser command timed out: ' + method));}, 60000);
  calls.set(id, {resolve, reject, timeout});
  socket.send(JSON.stringify({id, method, params}));
});
const evaluate = async (expression) => {
  const result = await command('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true});
  if (result.exceptionDetails) throw new Error('Browser test execution failed');
  return result.result.value;
};
const navigate = async (origin) => {
  await command('Page.navigate', {url: origin});
  for (let i = 0; i < 100; i++) {
    try { if (await evaluate('location.origin === ' + JSON.stringify(origin) + ' && typeof window.supabase?.createClient === "function"')) return; } catch {}
    await sleep(100);
  }
  throw new Error('Test page failed to load');
};
const script = (fn, args) => '(' + fn.toString() + ')(' + JSON.stringify(args) + ')';
const browserAccount = async ({credentials, apiUrl, key}) => {
  window.testClient = window.supabase.createClient(apiUrl, key, {
    auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false},
  });
  const {error, data} = await testClient.auth.signInWithPassword(credentials);
  return {error: error?.code ?? error?.name ?? null, user: data.user?.id ?? null};
};
try {
  servers.push(await serve(4173), await serve(4174));
  const a = await synthetic(), b = await synthetic();
  chrome = spawn(LOK_TEST_CHROME, [
    '--headless=new', '--disable-dev-shm-usage', '--disable-background-networking',
    '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0',
    '--remote-debugging-address=127.0.0.1', '--user-data-dir=' + profile, 'about:blank',
  ], {stdio: 'ignore'});
  let port;
  for (let i = 0; i < 150; i++) {
    try { port = Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); if (port) break; } catch {}
    await sleep(100);
  }
  assert(port, 'Chrome did not start');
  const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const tab = pages.find(p => p.type === 'page');
  assert(tab, 'No isolated Chrome page');
  socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {socket.addEventListener('open', resolve, {once:true}); socket.addEventListener('error', reject, {once:true});});
  socket.addEventListener('message', event => {
    const m = JSON.parse(event.data);
    if (!m.id || !calls.has(m.id)) return;
    const call = calls.get(m.id); calls.delete(m.id); clearTimeout(call.timeout);
    if (m.error) call.reject(new Error('CDP: ' + m.error.message)); else call.resolve(m.result);
  });
  await command('Page.enable');
  await command('WebAuthn.enable');
  await command('WebAuthn.addVirtualAuthenticator', {options: {
    protocol: 'ctap2', ctap2Version: 'ctap2_1', transport: 'internal',
    hasResidentKey: true, hasUserVerification: true, isUserVerified: true,
    automaticPresenceSimulation: true,
  }});
  await navigate(targetOrigin);
  const signed = await evaluate(script(browserAccount, {credentials: a.credentials, apiUrl: api.href, key: LOK_TEST_ANON}));
  assert.equal(signed.error, null, 'Synthetic browser login');
  assert.equal(signed.user, a.userId);
  const registered = await evaluate(`(async () => {
    const {data,error} = await testClient.auth.registerPasskey();
    const list = await testClient.auth.passkey.list();
    return {error: error?.code ?? error?.name ?? null, id: data?.id ?? null,
      listed: Array.isArray(list.data) ? list.data.map(x => x.id) : []};
  })()`);
  assert.equal(registered.error, null, 'Native registration failed: ' + registered.error);
  assert(registered.id && registered.listed.includes(registered.id), 'Registered passkey not listed');
  console.log('PASS Chromium WebAuthn passkey enrollment and account listing');

  const signedB = await evaluate(script(browserAccount, {credentials: b.credentials, apiUrl: api.href, key: LOK_TEST_ANON}));
  assert.equal(signedB.user, b.userId);
  const isolated = await evaluate(`(async () => {
    const listed = await testClient.auth.passkey.list();
    return {error: listed.error?.code ?? null, count: listed.data?.length ?? -1};
  })()`);
  assert.equal(isolated.error, null);
  assert.equal(isolated.count, 0, 'Other account may view first account passkeys');
  await evaluate("testClient.auth.signOut({scope:'local'}).then(x => x.error?.code ?? null)");
  const signedPasskey = await evaluate(`(async () => {
    const {data,error} = await testClient.auth.signInWithPasskey();
    return {error:error?.code ?? error?.name ?? null,user:data?.user?.id ?? null};
  })()`);
  assert.equal(signedPasskey.error, null, 'Native sign-in failed: ' + signedPasskey.error);
  assert.equal(signedPasskey.user, a.userId);
  console.log('PASS discoverable passkey sign-in and account isolation');

  // Same RP ID but an origin absent from the allowlist must reject registration.
  await navigate(wrongOrigin);
  const wrongLogin = await evaluate(script(browserAccount, {credentials: a.credentials, apiUrl: api.href, key: LOK_TEST_ANON}));
  assert.equal(wrongLogin.user, a.userId);
  const denied = await evaluate(`(async()=>{const result=await testClient.auth.registerPasskey();return Boolean(result.error);})()`);
  assert.equal(denied, true, 'Unapproved WebAuthn origin accepted');
  console.log('PASS wrong WebAuthn origin rejected');
  await navigate(targetOrigin);
  const again = await evaluate(script(browserAccount, {credentials: a.credentials, apiUrl: api.href, key: LOK_TEST_ANON}));
  assert.equal(again.user, a.userId);
  const removed = await evaluate(script(async id => {
    const result = await testClient.auth.passkey.delete({passkeyId:id});
    const list = await testClient.auth.passkey.list();
    return {error:result.error?.code ?? result.error?.name ?? null, present:list.data?.some(x=>x.id===id) ?? true};
  }, registered.id));
  assert.equal(removed.error, null, 'Passkey removal failed: ' + removed.error);
  assert.equal(removed.present, false, 'Removed passkey still listed');
  await evaluate("testClient.auth.signOut({scope:'local'}).then(x => x.error?.code ?? null)");
  const removedRejected = await evaluate(`(async()=>{const r=await testClient.auth.signInWithPasskey();return Boolean(r.error) && !r.data?.user;})()`);
  assert.equal(removedRejected, true, 'Deleted passkey still authenticates');
  console.log('PASS removed passkey cannot sign in');
} finally {
  socket?.close();
  if (chrome) {chrome.kill('SIGTERM'); await sleep(250);}
  for (const server of servers) server.close();
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
  await rm(profile, {recursive: true, force: true}).catch(() => {});
}
