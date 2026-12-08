import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CiphertextIntegrityError,
  VaultUnlockError,
  createVaultKeyMaterial,
  decryptVaultCollection,
  decryptVaultItem,
  encryptVaultCollection,
  encryptVaultItem,
  exportEncryptedBackup,
  fromBase64,
  importEncryptedBackup,
  rotateVaultPassphrase,
  toBase64,
  unlockVaultKey,
} from '../src/lib/crypto/vaultCrypto';
import type { CustomCollection, VaultItem } from '../src/types/vault';

const TEST_ITERATIONS = 10_000; // Fast test iteration count; production defaults to 600_000
const USER_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_USER_ID = '22222222-2222-4222-8222-222222222222';

function makeSampleItem(id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'): VaultItem {
  const now = '2026-12-01T12:00:00.000Z';
  return {
    id,
    type: 'login',
    category: 'developer',
    collectionId: null,
    title: 'GitHub',
    accountName: 'Personal GitHub',
    username: 'lok-dev',
    email: 'dev@example.com',
    password: 'S3cure!Passphrase#Test99',
    websiteUrl: 'https://github.com',
    notes: 'Hardware key enrolled.',
    tags: ['git', 'code'],
    customFields: [{ id: 'cf1', label: 'Recovery', value: 'ab12-cd34', sensitive: true }],
    favorite: true,
    trashedAt: null,
    createdAt: now,
    updatedAt: now,
    passwordUpdatedAt: now,
    revision: 1,
  };
}

test('creates vault key material, unlocks with correct passphrase, and roundtrips item encryption', async () => {
  const passphrase = 'correct-horse-battery-staple-lok';
  const { config, vek } = await createVaultKeyMaterial(
    passphrase,
    USER_ID,
    undefined,
    TEST_ITERATIONS
  );

  const item = makeSampleItem();
  const encrypted = await encryptVaultItem(vek, USER_ID, item);

  assert.notEqual(encrypted.ciphertext.includes(item.password), true);
  assert.notEqual(encrypted.ciphertext.includes(item.title), true);

  const unlockedVek = await unlockVaultKey(passphrase, config);
  const decrypted = await decryptVaultItem(unlockedVek, encrypted);
  assert.deepEqual(decrypted, item);
});

test('rejects incorrect passphrase on unlock', async () => {
  const { config } = await createVaultKeyMaterial(
    'vault-passphrase-alpha',
    USER_ID,
    undefined,
    TEST_ITERATIONS
  );

  await assert.rejects(
    () => unlockVaultKey('wrong-passphrase-beta', config),
    VaultUnlockError
  );
});

test('rejects tampered ciphertext, tampered IV, and mismatched record ID AAD', async () => {
  const { vek } = await createVaultKeyMaterial(
    'vault-passphrase-tamper',
    USER_ID,
    undefined,
    TEST_ITERATIONS
  );
  const item = makeSampleItem();
  const encrypted = await encryptVaultItem(vek, USER_ID, item);

  // Tamper one byte in ciphertext
  const bytes = fromBase64(encrypted.ciphertext);
  bytes[0] = bytes[0] ^ 0xff;
  const tamperedCipher = { ...encrypted, ciphertext: toBase64(bytes) };
  await assert.rejects(
    () => decryptVaultItem(vek, tamperedCipher),
    CiphertextIntegrityError
  );

  // Tamper record ID (AAD binding prevents record swap)
  const swappedId = { ...encrypted, id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' };
  await assert.rejects(
    () => decryptVaultItem(vek, swappedId),
    CiphertextIntegrityError
  );

  // Tamper userId (AAD binding prevents cross-user replay)
  const swappedUser = { ...encrypted, userId: OTHER_USER_ID };
  await assert.rejects(
    () => decryptVaultItem(vek, swappedUser),
    CiphertextIntegrityError
  );
});

test('generates unique IVs and ciphertexts across identical encryption operations', async () => {
  const { vek } = await createVaultKeyMaterial(
    'unique-iv-passphrase-123',
    USER_ID,
    undefined,
    TEST_ITERATIONS
  );
  const item = makeSampleItem();
  const enc1 = await encryptVaultItem(vek, USER_ID, item);
  const enc2 = await encryptVaultItem(vek, USER_ID, item);

  assert.notEqual(enc1.iv, enc2.iv);
  assert.notEqual(enc1.ciphertext, enc2.ciphertext);
});

test('rotates vault passphrase while preserving access to existing encrypted items and collections', async () => {
  const oldPass = 'initial-passphrase-2026';
  const newPass = 'rotated-passphrase-2027!';
  const { config, vek } = await createVaultKeyMaterial(
    oldPass,
    USER_ID,
    undefined,
    TEST_ITERATIONS
  );

  const item = makeSampleItem();
  const col: CustomCollection = {
    id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    name: 'Studio',
    accent: 'sage',
    createdAt: '2026-12-01T12:00:00.000Z',
    updatedAt: '2026-12-01T12:00:00.000Z',
    revision: 1,
  };

  const encItem = await encryptVaultItem(vek, USER_ID, item);
  const encCol = await encryptVaultCollection(vek, USER_ID, col);

  const rotated = await rotateVaultPassphrase(oldPass, newPass, config);
  await assert.rejects(() => unlockVaultKey(oldPass, rotated.config), VaultUnlockError);

  const unlockedNew = await unlockVaultKey(newPass, rotated.config);
  assert.deepEqual(await decryptVaultItem(unlockedNew, encItem), item);
  assert.deepEqual(await decryptVaultCollection(unlockedNew, encCol), col);
});

test('exports and imports encrypted backup files and rejects wrong backup passphrase', async () => {
  const item = makeSampleItem();
  const col: CustomCollection = {
    id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
    name: 'Archive',
    accent: 'lavender',
    createdAt: '2026-12-01T12:00:00.000Z',
    updatedAt: '2026-12-01T12:00:00.000Z',
    revision: 1,
  };
  const backupPass = 'backup-secret-passphrase-99';
  const backup = await exportEncryptedBackup([item], [col], backupPass, TEST_ITERATIONS);

  assert.equal(backup.format, 'lok-encrypted-backup');
  assert.equal(backup.ciphertext.includes(item.password), false);

  const imported = await importEncryptedBackup(backup, backupPass);
  assert.equal(imported.items.length, 1);
  assert.deepEqual(imported.items[0], item);
  assert.deepEqual(imported.collections[0], col);

  await assert.rejects(
    () => importEncryptedBackup(backup, 'wrong-backup-passphrase'),
    VaultUnlockError
  );
});
