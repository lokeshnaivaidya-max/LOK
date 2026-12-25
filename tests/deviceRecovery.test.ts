import test from 'node:test';
import assert from 'node:assert/strict';
import { decryptDeviceRecovery, encryptDeviceRecovery } from '../src/lib/crypto/deviceRecovery';
import { generatePersonalRecoveryKey } from '../src/lib/crypto/recoveryKey';
import { fromBase64, toBase64 } from '../src/lib/crypto/vaultCrypto';

const binding = { id: 'vault-a', userId: 'user-a', recoveryKeyFingerprint: 'fingerprint-a' };
test('device recovery AES-GCM only restores with matching PRF and account/vault binding', async () => {
  const prf = crypto.getRandomValues(new Uint8Array(32));
  const secret = generatePersonalRecoveryKey();
  const sealed = await encryptDeviceRecovery(binding, secret, prf.slice());
  assert.equal(await decryptDeviceRecovery(binding, sealed, prf.slice()), secret);
  assert.ok(!JSON.stringify(sealed).includes(secret));
  await assert.rejects(decryptDeviceRecovery(binding, sealed, crypto.getRandomValues(new Uint8Array(32))));
  for (const other of [{ ...binding, id: 'another-vault' }, { ...binding, userId: 'another-user' }, { ...binding, recoveryKeyFingerprint: 'rotated' }]) {
    await assert.rejects(decryptDeviceRecovery(other, sealed, prf.slice()));
  }
  const tampered = fromBase64(sealed.ciphertext); tampered[0] ^= 1;
  await assert.rejects(decryptDeviceRecovery(binding, { ...sealed, ciphertext: toBase64(tampered) }, prf.slice()));
  await assert.rejects(encryptDeviceRecovery(binding, secret, new Uint8Array(16)));
});
test('device recovery wipes temporary PRF bytes and uses different random IVs', async () => {
  const key = crypto.getRandomValues(new Uint8Array(32));
  const copy = key.slice();
  const secret = generatePersonalRecoveryKey();
  const first = await encryptDeviceRecovery(binding, secret, copy);
  assert.ok(copy.every(byte => byte === 0));
  const second = await encryptDeviceRecovery(binding, secret, key.slice());
  assert.notEqual(first.iv, second.iv);
  assert.notEqual(first.ciphertext, second.ciphertext);
});

test('enrollment stores only wrapped recovery data; device assertion restores original key, unsupported PRF fails closed', async () => {
  const { createVaultKeyMaterial, unwrapVekExtractableWithPassphrase } = await import('../src/lib/crypto/vaultCrypto');
  const { wrapExtractableVekWithRecoveryKey } = await import('../src/lib/crypto/recoveryKey');
  const { enrollDeviceRecovery, recoverWithDevice, hasDeviceRecovery, removeDeviceRecovery } = await import('../src/lib/crypto/deviceRecovery');
  const passphrase = 'test-only-device-recovery-passphrase';
  const { config } = await createVaultKeyMaterial(passphrase, 'device-test-user');
  const extracted = await unwrapVekExtractableWithPassphrase(passphrase, config);
  const { config: recoveryConfig, recoveryKey } = await wrapExtractableVekWithRecoveryKey(extracted, config);
  const descriptors = new Map(['window', 'navigator', 'PublicKeyCredential', 'localStorage'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const data = new Map<string, string>();
  const id = crypto.getRandomValues(new Uint8Array(32));
  const prf = crypto.getRandomValues(new Uint8Array(32));
  let supported = false;
  let assertions = 0;
  const credential = () => ({ rawId: id.slice().buffer, getClientExtensionResults: () => supported ? { prf: { results: { first: prf.slice().buffer } } } : {} });
  const define = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { configurable: true, value });
  try {
    define('window', { isSecureContext: true });
    define('PublicKeyCredential', function () {});
    define('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, value: string) => data.set(k, value), removeItem: (k: string) => data.delete(k) });
    define('navigator', { credentials: {
      create: async ({ publicKey }: CredentialCreationOptions) => { assert.equal(publicKey?.authenticatorSelection?.userVerification, 'required'); return credential(); },
      get: async ({ publicKey }: CredentialRequestOptions) => { assertions++; assert.equal(publicKey?.userVerification, 'required'); return credential(); },
    } });
    await assert.rejects(enrollDeviceRecovery(recoveryConfig, recoveryKey), /does not support/);
    assert.equal(data.size, 0);
    supported = true;
    await enrollDeviceRecovery(recoveryConfig, recoveryKey);
    assert.equal(data.size, 1);
    const stored = [...data.values()][0];
    assert.deepEqual(Object.keys(JSON.parse(stored)).sort(),
      ['version', 'userId', 'fingerprint', 'credential', 'salt', 'iv', 'ciphertext'].sort());
    assert.ok(!stored.includes(recoveryKey));
    assert.ok(!stored.includes(passphrase));
    assert.ok(!stored.includes(toBase64(prf)));
    assert.ok(hasDeviceRecovery(recoveryConfig));
    assert.equal(await recoverWithDevice(recoveryConfig), recoveryKey);
    assert.ok(assertions >= 3);
    assert.ok(!hasDeviceRecovery({ ...recoveryConfig, recoveryKeyFingerprint: 'rotated' }));
    removeDeviceRecovery(recoveryConfig);
    assert.ok(!hasDeviceRecovery(recoveryConfig));
  } finally {
    for (const [name, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
});
