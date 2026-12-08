import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createVaultKeyMaterial,
  decryptVaultCollection,
  decryptVaultItem,
  encryptVaultCollection,
  encryptVaultItem,
  unlockVaultKey,
  unwrapVekExtractableWithPassphrase,
} from '../src/lib/crypto/vaultCrypto';
import {
  buildPrintableRecoveryKitHtml,
  computeRecoveryKeyFingerprint,
  enrollOrRotateRecoveryKey,
  generatePersonalRecoveryKey,
  parseRecoveryKey,
  recoverVaultWithRecoveryKey,
  revokeRecoveryKey,
  verifyRecoveryKeyForConfig,
  wrapExtractableVekWithRecoveryKey,
} from '../src/lib/crypto/recoveryKey';
import type { CustomCollection, VaultConfigRecord, VaultItem } from '../src/types/vault';

test('Personal Recovery Key uses 256-bit Base32 format, validates checksum length, and fingerprints deterministically', async () => {
  const key1 = generatePersonalRecoveryKey();
  const key2 = generatePersonalRecoveryKey();
  assert.notEqual(key1, key2);
  assert.ok(key1.startsWith('LOK-'));

  const bytes = parseRecoveryKey(key1.toLowerCase().replaceAll('-', ' '));
  assert.equal(bytes.length, 32);

  const fpA = await computeRecoveryKeyFingerprint(key1);
  const fpB = await computeRecoveryKeyFingerprint(key1.toLowerCase());
  assert.equal(fpA, fpB);
  assert.match(fpA, /^[0-9A-F]{2}(:[0-9A-F]{2}){5}$/);

  assert.throws(() => parseRecoveryKey('LOK-SHORT-KEY'), /Invalid recovery key/);
});

test('Forgot passphrase recovery preserves VEK, encrypted credentials, and collections', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const originalPassphrase = 'original-strong-passphrase-2026';
  const newPassphrase = 'brand-new-strong-passphrase-2026!';

  const { config: baseConfig, vek: originalVek } = await createVaultKeyMaterial(
    originalPassphrase,
    userId
  );
  const extractableVek = await unwrapVekExtractableWithPassphrase(originalPassphrase, baseConfig);
  const { config: configWithRecovery, recoveryKey } = await wrapExtractableVekWithRecoveryKey(
    extractableVek,
    baseConfig
  );

  // Encrypt existing credential + collection BEFORE recovery
  const item: VaultItem = {
    id: '22222222-2222-4222-8222-222222222222',
    type: 'login',
    category: 'email',
    collectionId: '33333333-3333-4333-8333-333333333333',
    title: 'GitHub Work',
    accountName: 'Work',
    username: 'octocat',
    email: 'octo@example.com',
    password: 'super-secret-password-v1',
    passwordHistory: [
      { id: 'hist-1', password: 'older-password-0', changedAt: '2026-01-01T00:00:00.000Z' },
    ],
    websiteUrl: 'https://github.com',
    notes: 'Preserve this note intact.',
    tags: [],
    customFields: [],
    favorite: true,
    trashedAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    passwordUpdatedAt: '2026-01-02T00:00:00.000Z',
    revision: 3,
  };
  const collection: CustomCollection = {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Engineering',
    accent: 'sage',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    revision: 1,
  };

  const encryptedItem = await encryptVaultItem(originalVek, userId, item);
  const encryptedCollection = await encryptVaultCollection(originalVek, userId, collection);

  // Verify wrong recovery key fails without altering anything
  const wrongKey = generatePersonalRecoveryKey();
  await assert.rejects(
    verifyRecoveryKeyForConfig(wrongKey, configWithRecovery),
    /could not verify or unwrap/
  );

  // Execute recovery using valid key + new passphrase
  const { config: recoveredConfig, vek: unlockedNewVek } = await recoverVaultWithRecoveryKey(
    recoveryKey,
    newPassphrase,
    configWithRecovery
  );

  // Old passphrase must no longer unlock; new passphrase MUST unlock
  await assert.rejects(unlockVaultKey(originalPassphrase, recoveredConfig));
  const reopenedVek = await unlockVaultKey(newPassphrase, recoveredConfig);

  // Existing items and collections decrypt seamlessly with the re-wrapped VEK
  const decryptedItem = await decryptVaultItem(reopenedVek, encryptedItem);
  const decryptedCol = await decryptVaultCollection(unlockedNewVek, encryptedCollection);
  assert.equal(decryptedItem.title, 'GitHub Work');
  assert.equal(decryptedItem.password, 'super-secret-password-v1');
  assert.equal(decryptedItem.passwordHistory?.[0]?.password, 'older-password-0');
  assert.equal(decryptedCol.name, 'Engineering');
});

test('Rotating or revoking Recovery Key invalidates old keys while preserving legacy v1 vaults', async () => {
  const userId = '44444444-4444-4444-8444-444444444444';
  const pass = 'my-secure-passphrase-123';
  const { config: v1Config, vek: v1Vek } = await createVaultKeyMaterial(pass, userId);

  // Legacy v1 vault without recovery columns should reject recovery attempts cleanly
  const randomKey = generatePersonalRecoveryKey();
  await assert.rejects(
    recoverVaultWithRecoveryKey(randomKey, 'another-pass-1234', v1Config),
    /not configured/
  );

  // Enroll recovery key on existing v1 vault
  const { config: enrolled, recoveryKey: firstKey } = await enrollOrRotateRecoveryKey(
    pass,
    v1Config
  );
  assert.ok(enrolled.recoveryWrappedVek);
  assert.equal(await verifyRecoveryKeyForConfig(firstKey, enrolled), true);

  // Rotate recovery key -> old key fails, new key succeeds
  const { config: rotated, recoveryKey: secondKey } = await enrollOrRotateRecoveryKey(
    pass,
    enrolled
  );
  assert.notEqual(firstKey, secondKey);
  await assert.rejects(verifyRecoveryKeyForConfig(firstKey, rotated));
  assert.equal(await verifyRecoveryKeyForConfig(secondKey, rotated), true);

  // Revoke recovery key -> passphrase still unlocks original items, recovery key cleared
  const { config: revoked } = await revokeRecoveryKey(pass, rotated as VaultConfigRecord);
  assert.equal(revoked.recoveryWrappedVek, null);
  await assert.rejects(verifyRecoveryKeyForConfig(secondKey, revoked));

  const unlockedAfterRevoke = await unlockVaultKey(pass, revoked);
  assert.ok(unlockedAfterRevoke);
  assert.ok(v1Vek);

  // Printable HTML escapes malicious characters and stays offline-safe
  const html = buildPrintableRecoveryKitHtml({
    accountEmail: 'alice@example.com',
    accountName: 'Alice <script>alert(1)</script>',
    recoveryKey: secondKey,
    fingerprint: 'AA:BB:CC:DD:EE:FF',
  });
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('Alice &lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes(secondKey));
});
