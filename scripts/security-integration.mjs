import assert from 'node:assert/strict';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

const { LOK_TEST_URL: url, LOK_TEST_ANON: anon, LOK_TEST_ADMIN: service, LOK_TEST_DB: db } = process.env;
const strict = process.argv.includes('--strict');
assert(url && anon && service && db, 'Missing disposable-stack configuration');
assert.equal(new URL(url).hostname, '127.0.0.1', 'Local Auth only');
assert.equal(new URL(db).hostname, '127.0.0.1', 'Local database only');
const opts = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(url, service, opts);
const client = () => createClient(url, anon, opts);
const users = [];
const requireOk = (result, label) => {
  assert(!result.error, label + ': ' + (result.error?.code ?? result.error?.status ?? ''));
  return result.data;
};
const sql = (query) => execFileSync('psql', [db, '-v', 'ON_ERROR_STOP=1', '-Atq', '-c', query], { encoding: 'utf8' }).trim();
const sessionId = (session) => {
  const sid = JSON.parse(Buffer.from(session.access_token.split('.')[1], 'base64url')).session_id;
  assert.match(sid, /^[0-9a-f-]{36}$/);
  return sid;
};
const totp = (secret) => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = secret.toUpperCase().replace(/=+$/, '').split('').map(c => {
    assert(alphabet.includes(c), 'Unexpected TOTP secret encoding');
    return alphabet.indexOf(c).toString(2).padStart(5, '0');
  }).join('');
  const key = Buffer.from(bits.match(/.{8}/g).map(x => parseInt(x, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = createHmac('sha1', key).update(counter).digest();
  return ((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1000000).toString().padStart(6,'0');
};
const account = async () => {
  const credentials = { email: 'lok-security-' + randomUUID() + '@example.com', password: randomUUID() + 'Aa1!' };
  const { user } = requireOk(await admin.auth.admin.createUser({ ...credentials, email_confirm: true }), 'Create synthetic account');
  users.push(user.id);
  const c = client();
  const { session } = requireOk(await c.auth.signInWithPassword(credentials), 'Sign in synthetic account');
  assert(session, 'Expected signed Auth session');
  return { c, id: user.id, credentials, sid: sessionId(session) };
};
const read = async (c, id) => requireOk(await c.from('vault_items').select('id').eq('id', id), 'Read fixture');
const active = async (c) => requireOk(await c.rpc('is_current_session_active'), 'Check active session');
const fixture = (user_id) => ({ id: randomUUID(), user_id, ciphertext: 'synthetic-not-a-real-vault-item', iv: 'synthetic-iv-000', revision: 1, encryption_version: 1 });
try {
  const a = await account(), b = await account(), guest = client();
  assert.equal(await active(a.c), true);
  assert.equal(await active(b.c), true);
  const ai = fixture(a.id), bi = fixture(b.id);
  requireOk(await a.c.from('vault_items').insert(ai), 'A insert own row');
  requireOk(await b.c.from('vault_items').insert(bi), 'B insert own row');
  assert.equal((await read(a.c, ai.id)).length, 1);
  assert.equal((await read(b.c, bi.id)).length, 1);
  assert.equal((await read(a.c, bi.id)).length, 0);
  assert.equal((await read(b.c, ai.id)).length, 0);
  assert((await a.c.from('vault_items').insert(fixture(b.id))).error, 'Cross-owner insert must fail');
  assert.equal(requireOk(await a.c.from('vault_items').update({ ciphertext: 'unauthorized-change-attempt' }).eq('id', bi.id).select('id'), 'Cross-owner update').length, 0);
  assert.equal(requireOk(await a.c.from('vault_items').delete().eq('id', bi.id).select('id'), 'Cross-owner delete').length, 0);
  assert.equal((await read(b.c, bi.id)).length, 1);
  const guestResult = await guest.from('vault_items').select('id');
  assert(guestResult.error || guestResult.data.length === 0, 'Anonymous read denied');
  const sessionHash = createHash('sha256').update(a.id + ':sid:' + a.sid).digest('hex');
  const rpc = { p_user_id: a.id, p_session_id: a.sid, p_session_key_hash: sessionHash };
  assert((await a.c.rpc('lok_service_session_is_active', rpc)).error, 'Service RPC denied to signed user');
  assert((await guest.rpc('lok_service_session_is_active', rpc)).error, 'Service RPC denied to anonymous');
  assert.equal(requireOk(await admin.rpc('lok_service_session_is_active', rpc), 'Service active check'), true);
  assert.equal(requireOk(await admin.rpc('lok_service_session_is_active', {...rpc, p_session_id: b.sid}), 'Wrong session'), false);
  console.log('PASS real Auth sessions, owning access, cross-account CRUD isolation, anonymous and service grant boundaries');

  const enrolled = requireOk(await a.c.auth.mfa.enroll({ factorType: 'totp' }), 'TOTP enrollment');
  const challenge = requireOk(await a.c.auth.mfa.challenge({ factorId: enrolled.id }), 'TOTP challenge');
  requireOk(await a.c.auth.mfa.verify({ factorId: enrolled.id, challengeId: challenge.id, code: totp(enrolled.totp.secret) }), 'TOTP verification');
  assert.equal((await read(a.c, ai.id)).length, 1, 'AAL2 may access owner fixture');
  const low = client();
  const lowSession = requireOk(await low.auth.signInWithPassword(a.credentials), 'New AAL1 session').session;
  assert.equal((await read(low, ai.id)).length, 0, 'AAL1 blocked after enrolled MFA');
  const verified = requireOk(await a.c.auth.getSession(), 'Get verified session').session;
  const verifiedSid = sessionId(verified);
  const lowSid = sessionId(lowSession);
  assert.notEqual(lowSid, verifiedSid);
  console.log('PASS TOTP enrollment, verification, AAL1 rejection, AAL2 owner access');

  if (strict) {
    sql("update auth.sessions set not_after = now() - interval '1 minute' where id = '" + verifiedSid + "';");
    assert.equal(await active(a.c), false, 'Expired session rejected');
    assert.equal((await read(a.c, ai.id)).length, 0);
    sql("update auth.sessions set not_after = null where id = '" + verifiedSid + "';");
    assert.equal(await active(a.c), true);
    // Exercise a JWT with a missing/wrong session claim at the database boundary.
    for (const sid of [null, b.sid]) {
      const claims = JSON.stringify({ sub: a.id, role: 'authenticated', aal: 'aal2', ...(sid ? { session_id: sid } : {}) });
      const result = sql("begin; set local role authenticated; select set_config('request.jwt.claims', '" + claims + "', true); select public.is_current_session_active(); rollback;");
      assert.equal(result.split('\n').at(-1), 'f', 'Invalid session claim rejected');
    }
  }
  const hash = createHash('sha256').update(a.id + ':sid:' + verifiedSid).digest('hex');
  requireOk(await admin.from('user_sessions').upsert({ user_id: a.id, session_key_hash: hash, device_type: 'Desktop', browser_name: 'CI', os_name: 'CI', user_agent_summary: 'CI', revoked_at: new Date().toISOString(), revoked_scope: 'admin' }, {onConflict:'user_id,session_key_hash'}), 'Revoke synthetic session');
  assert.equal(await active(a.c), false, 'Revoked session rejected');
  assert.equal((await read(a.c, ai.id)).length, 0);
  sql("delete from auth.sessions where id = '" + b.sid + "';");
  if (strict) {
    assert.equal(await active(b.c), false, 'Deleted Auth session rejected');
    assert.equal((await read(b.c, bi.id)).length, 0);
  }
  console.log('PASS revoked session checks' + (strict ? ', expired, missing, wrong and deleted session checks' : ''));
} finally {
  for (const id of users) requireOk(await admin.auth.admin.deleteUser(id), 'Remove synthetic account');
}
