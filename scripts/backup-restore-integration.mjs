import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import {
  createVaultKeyMaterial, unlockVaultKey, encryptVaultItem, decryptVaultItem,
  encryptVaultCollection, decryptVaultCollection,
} from '../src/lib/crypto/vaultCrypto.ts';
import { enrollOrRotateRecoveryKey, recoverVaultWithRecoveryKey } from '../src/lib/crypto/recoveryKey.ts';

// Destructive only inside the empty, disposable GitHub Actions Supabase stack.
// Never run this drill on a hosted project, a developer database, or real users.
const { LOK_TEST_URL: url, LOK_TEST_ANON: anon, LOK_TEST_ADMIN: service, LOK_TEST_DB: db } = process.env;
assert.equal(process.env.GITHUB_ACTIONS, 'true', 'CI-only restore drill');
assert(url && anon && service && db, 'Missing disposable-stack configuration');
const api = new URL(url), database = new URL(db);
assert.equal(api.hostname, '127.0.0.1');
assert.equal(api.protocol, 'http:');
assert.equal(database.hostname, '127.0.0.1');
assert.equal(database.username, 'postgres');
assert.equal(database.pathname, '/postgres');
assert(['postgres:', 'postgresql:'].includes(database.protocol));
const containers = execFileSync('docker', ['ps', '--filter', 'name=^/supabase_db_', '--format', '{{.Names}}'], { encoding: 'utf8' }).trim().split('\n');
assert.equal(containers.length, 1, 'Expected exactly one disposable DB container');
const container = containers[0];
assert.match(container, /^supabase_db_[A-Za-z0-9_-]+$/);
const ports = JSON.parse(execFileSync('docker', ['inspect', '--format', '{{json .NetworkSettings.Ports}}', container], { encoding: 'utf8' }));
assert(ports['5432/tcp']?.some(p => p.HostPort === database.port), 'Container must match local DB URL');

const pg = (command, args, input) => execFileSync('docker', [
  'exec', '-i', '-e', 'PGPASSWORD=' + decodeURIComponent(database.password), container,
  command, ...args,
], { input, maxBuffer: 16 * 1024 * 1024 });
const connection = ['--host=127.0.0.1', '--username=postgres', '--dbname=postgres'];
const sql = query => pg('psql', [...connection, '-Atq', '-v', 'ON_ERROR_STOP=1', '-c', query]).toString().trim();
const tables = [
  'auth.users', 'auth.identities', 'public.vault_configs', 'public.vault_items', 'public.vault_collections',
];
for (const table of tables) assert.equal(sql('select count(*) from ' + table), '0', 'Restore drill requires empty ' + table);

const opts = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(url, service, opts);
const client = () => createClient(url, anon, opts);
const ok = (result, label) => {
  assert(!result.error, label + ': ' + (result.error?.code ?? result.error?.status ?? ''));
  return result.data;
};
const ids = [];
async function account() {
  const credentials = { email: 'lok-backup-' + randomUUID() + '@example.com', password: randomUUID() + 'Aa1!' };
  const { user } = ok(await admin.auth.admin.createUser({ ...credentials, email_confirm: true }), 'Create synthetic account');
  ids.push(user.id);
  const c = client();
  ok(await c.auth.signInWithPassword(credentials), 'Sign in synthetic account');
  return { c, id: user.id, credentials };
}
function configRow(c) {
  return {
    id: c.id, user_id: c.userId, kdf_algorithm: c.kdfAlgorithm, kdf_iterations: c.kdfIterations,
    kdf_salt: c.kdfSalt, wrapped_vek: c.wrappedVek, wrap_iv: c.wrapIv,
    encryption_version: c.encryptionVersion, recovery_wrapped_vek: c.recoveryWrappedVek,
    recovery_wrap_iv: c.recoveryWrapIv, recovery_kdf_salt: c.recoveryKdfSalt,
    recovery_key_fingerprint: c.recoveryKeyFingerprint, recovery_key_version: c.recoveryKeyVersion,
    recovery_enabled_at: c.recoveryEnabledAt, recovery_rotated_at: c.recoveryRotatedAt,
  };
}
function readConfig(r) {
  return {
    id: r.id, userId: r.user_id, kdfAlgorithm: r.kdf_algorithm, kdfIterations: r.kdf_iterations,
    kdfSalt: r.kdf_salt, wrappedVek: r.wrapped_vek, wrapIv: r.wrap_iv,
    encryptionVersion: r.encryption_version, recoveryWrappedVek: r.recovery_wrapped_vek,
    recoveryWrapIv: r.recovery_wrap_iv, recoveryKdfSalt: r.recovery_kdf_salt,
    recoveryKeyFingerprint: r.recovery_key_fingerprint, recoveryKeyVersion: r.recovery_key_version,
    recoveryEnabledAt: r.recovery_enabled_at, recoveryRotatedAt: r.recovery_rotated_at,
    createdAt: r.created_at, updatedAt: r.updated_at,
  };
}
function recordRow(r) {
  return {
    id: r.id, user_id: r.userId, ciphertext: r.ciphertext, iv: r.iv,
    encryption_version: r.encryptionVersion, revision: r.revision, deleted_at: r.deletedAt,
  };
}
function readRecord(r) {
  return {
    id: r.id, userId: r.user_id, ciphertext: r.ciphertext, iv: r.iv,
    encryptionVersion: r.encryption_version, revision: r.revision, deletedAt: r.deleted_at,
    createdAt: r.created_at, updatedAt: r.updated_at,
  };
}
try {
  const a = await account(), b = await account();
  const passphrase = 'synthetic-passphrase-' + randomUUID();
  const initial = await createVaultKeyMaterial(passphrase, a.id);
  const { config, recoveryKey, vek } = await enrollOrRotateRecoveryKey(passphrase, initial.config);
  const now = new Date().toISOString();
  const collection = { id: randomUUID(), name: 'Synthetic collection', accent: 'sage', createdAt: now, updatedAt: now, revision: 1 };
  const item = {
    id: randomUUID(), type: 'login', category: 'personal', collectionId: collection.id,
    title: 'Synthetic backup fixture', accountName: 'Synthetic account', username: 'dummy',
    email: 'fixture@example.com', password: 'synthetic-vault-value-' + randomUUID(),
    websiteUrl: 'https://example.com', notes: '', tags: [], customFields: [], favorite: false,
    trashedAt: null, createdAt: now, updatedAt: now, passwordUpdatedAt: now, revision: 1,
  };
  const encryptedItem = await encryptVaultItem(vek, a.id, item);
  const encryptedCollection = await encryptVaultCollection(vek, a.id, collection);
  ok(await a.c.from('vault_configs').insert(configRow(config)), 'Store wrapped key and recovery metadata');
  ok(await a.c.from('vault_items').insert(recordRow(encryptedItem)), 'Store encrypted item');
  ok(await a.c.from('vault_collections').insert(recordRow(encryptedCollection)), 'Store encrypted collection');

  // Match pg_dump/pg_restore to the DB version inside its own Docker image.
  // Store the archive only in memory; never print or upload backup contents.
  const archive = pg('pg_dump', [...connection, '--format=custom', '--data-only',
    '--no-owner', '--no-privileges', ...tables.flatMap(t => ['--table=' + t])]);
  assert.equal(archive.subarray(0, 5).toString(), 'PGDMP');
  const toc = pg('pg_restore', ['--list'], archive).toString();
  for (const table of tables) {
    const [schema, name] = table.split('.');
    assert(toc.includes('TABLE DATA ' + schema + ' ' + name + ' '), 'Missing archive member ' + table);
  }
  // Prove the logical archive does not carry the raw vault secret, passphrase, or recovery key.
  const dumpText = pg('pg_restore', ['--data-only', '--file=-'], archive);
  for (const value of [item.password, passphrase, recoveryKey, a.credentials.password, b.credentials.password]) {
    assert(!dumpText.includes(value), 'Unexpected plaintext secret in logical archive');
  }
  console.log('PASS logical archive includes Auth and encrypted vault rows, without raw fixture secrets');

  // Delete the two generated identities with cascading vault deletion; no real users exist.
  for (const id of ids) ok(await admin.auth.admin.deleteUser(id), 'Remove synthetic account');
  for (const table of tables) assert.equal(sql('select count(*) from ' + table), '0', 'Expected deletion of ' + table);

  // Restore in FK order against the migration-replayed schema. Do not restore
  // active sessions, OTPs, or temporary recovery authorizations from backup.
  for (const table of tables) {
    const [schema, name] = table.split('.');
    pg('pg_restore', [...connection, '--data-only', '--exit-on-error', '--single-transaction',
      '--no-owner', '--no-privileges', '--schema=' + schema, '--table=' + name], archive);
  }
  assert.equal(sql('select count(*) from auth.users'), '2');
  const restoredA = client(), restoredB = client();
  assert.equal(ok(await restoredA.auth.signInWithPassword(a.credentials), 'Sign in restored account A').user.id, a.id);
  assert.equal(ok(await restoredB.auth.signInWithPassword(b.credentials), 'Sign in restored account B').user.id, b.id);

  const cfg = readConfig(ok(await restoredA.from('vault_configs').select('*').eq('user_id', a.id).single(), 'Read restored wrapped key'));
  assert.equal(cfg.wrappedVek, config.wrappedVek);
  assert.equal(cfg.recoveryWrappedVek, config.recoveryWrappedVek);
  const restoredItem = readRecord(ok(await restoredA.from('vault_items').select('*').eq('id', item.id).single(), 'Read restored item'));
  const restoredCollection = readRecord(ok(await restoredA.from('vault_collections').select('*').eq('id', collection.id).single(), 'Read restored collection'));
  assert.equal(restoredItem.ciphertext, encryptedItem.ciphertext);
  assert.equal(restoredCollection.ciphertext, encryptedCollection.ciphertext);
  const unlocked = await unlockVaultKey(passphrase, cfg);
  assert.deepEqual(await decryptVaultItem(unlocked, restoredItem), item);
  assert.deepEqual(await decryptVaultCollection(unlocked, restoredCollection), collection);
  await assert.rejects(() => unlockVaultKey('incorrect-passphrase', cfg));
  const recovered = await recoverVaultWithRecoveryKey(recoveryKey, 'new-synthetic-passphrase-' + randomUUID(), cfg);
  assert.deepEqual(await decryptVaultItem(recovered.vek, restoredItem), item);
  console.log('PASS restored identities, passphrase unlock, recovery key, item and collection decryption');

  for (const table of tables.slice(2)) {
    const result = await restoredB.from(table.split('.')[1]).select('id').eq('user_id', a.id);
    assert.equal(ok(result, 'Read other vault rows').length, 0);
    const guest = await client().from(table.split('.')[1]).select('id');
    assert(guest.error || guest.data.length === 0, 'Anonymous access must be denied');
  }
  console.log('PASS restored data remains protected by cross-account and anonymous RLS');
} finally {
  // The CI stack is also destroyed in an always() workflow step.
  for (const id of ids) {
    const result = await admin.auth.admin.getUserById(id);
    if (result.data?.user) ok(await admin.auth.admin.deleteUser(id), 'Remove restored synthetic account');
  }
}
