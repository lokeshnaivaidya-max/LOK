// A device-local, user-verified WebAuthn PRF backup of the existing random recovery key.
// No passphrase, PRF output, or readable recovery key is persisted. The cloud recovery
// flow remains unchanged and still requires email authorization and any enrolled MFA.
import type { VaultConfigRecord } from '../../types/vault';
import { fromBase64, getRandomBytes, getSubtle, toBase64 } from './vaultCrypto';
import { verifyRecoveryKeyForConfig } from './recoveryKey';

type Binding = Pick<VaultConfigRecord, 'id' | 'userId' | 'recoveryKeyFingerprint'>;
type DeviceRecord = { version: 1; userId: string; fingerprint: string; credential: string; salt: string; iv: string; ciphertext: string };
type PrfResult = { prf?: { enabled?: boolean; results?: { first?: ArrayBuffer } } };
const keyName = (config: Binding) => 'lok-device-recovery-v1:' + config.id;
const aad = (config: Binding) => new TextEncoder().encode(JSON.stringify(['LOK-device-recovery-v1', config.id, config.userId, config.recoveryKeyFingerprint]));
const extension = (salt: Uint8Array<ArrayBuffer>) => ({ prf: { eval: { first: salt } } } as AuthenticationExtensionsClientInputs);

export function supportsDeviceRecovery(): boolean {
  return typeof window !== 'undefined' && window.isSecureContext &&
    typeof PublicKeyCredential !== 'undefined' && Boolean(navigator.credentials);
}

function readRecord(config: Binding): DeviceRecord | null {
  try {
    const raw = localStorage.getItem(keyName(config));
    if (!raw || raw.length > 16000) return null;
    const r = JSON.parse(raw) as DeviceRecord;
    if (r.version !== 1 || r.userId !== config.userId || !config.recoveryKeyFingerprint ||
        r.fingerprint !== config.recoveryKeyFingerprint ||
        !r.credential || fromBase64(r.salt).length !== 32 || fromBase64(r.iv).length !== 12 ||
        !r.ciphertext) return null;
    return r;
  } catch { return null; }
}

export function hasDeviceRecovery(config: Binding): boolean {
  return Boolean(readRecord(config));
}
export function removeDeviceRecovery(config: Binding): void {
  localStorage.removeItem(keyName(config));
}

async function assertionPrf(credentialId: Uint8Array<ArrayBuffer>, salt: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const credential = await navigator.credentials.get({ publicKey: {
    challenge: getRandomBytes(32),
    allowCredentials: [{ type: 'public-key', id: credentialId }],
    userVerification: 'required',
    timeout: 60000,
    extensions: extension(salt),
  } }) as PublicKeyCredential | null;
  if (!credential || toBase64(new Uint8Array(credential.rawId)) !== toBase64(credentialId)) {
    throw new Error('Device verification was not completed.');
  }
  const result = (credential.getClientExtensionResults() as PrfResult).prf?.results?.first;
  if (!result || result.byteLength !== 32) throw new Error('This passkey does not support encrypted recovery. Use a compatible device or save a backup.');
  return new Uint8Array(result);
}

async function prfKey(prf: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  if (prf.length !== 32) throw new Error('Invalid device recovery key.');
  try { return await getSubtle().importKey('raw', prf, 'AES-GCM', false, ['encrypt', 'decrypt']); }
  finally { prf.fill(0); }
}

export async function encryptDeviceRecovery(config: Binding, secret: string, prf: Uint8Array<ArrayBuffer>) {
  const key = await prfKey(prf);
  const iv = getRandomBytes(12);
  const bytes = new TextEncoder().encode(secret);
  try {
    const ciphertext = await getSubtle().encrypt({ name: 'AES-GCM', iv, additionalData: aad(config) }, key, bytes);
    return { iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(ciphertext)) };
  } finally { bytes.fill(0); }
}

export async function decryptDeviceRecovery(config: Binding, record: Pick<DeviceRecord, 'iv' | 'ciphertext'>, prf: Uint8Array<ArrayBuffer>): Promise<string> {
  const key = await prfKey(prf);
  const decoded = new Uint8Array(await getSubtle().decrypt({ name: 'AES-GCM', iv: fromBase64(record.iv), additionalData: aad(config) }, key, fromBase64(record.ciphertext)));
  try { return new TextDecoder().decode(decoded); }
  finally { decoded.fill(0); }
}

export async function enrollDeviceRecovery(config: VaultConfigRecord, secret: string, email?: string): Promise<void> {
  if (!supportsDeviceRecovery() || !config.recoveryKeyFingerprint) throw new Error('Device recovery is unavailable in this browser.');
  await verifyRecoveryKeyForConfig(secret, config);
  const salt = getRandomBytes(32);
  const credential = await navigator.credentials.create({ publicKey: {
    challenge: getRandomBytes(32),
    rp: { name: 'L.O.K' },
    user: { id: new TextEncoder().encode(config.userId), name: email || config.userId, displayName: email || 'L.O.K account' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
    timeout: 60000, attestation: 'none', extensions: extension(salt),
  } }) as PublicKeyCredential | null;
  if (!credential) throw new Error('Device passkey creation was cancelled.');
  const id = new Uint8Array(credential.rawId);
  // A second, user-verified assertion confirms the credential actually supports PRF
  // before its encrypted backup is saved. Unsupported authenticators fail closed.
  const prf = await assertionPrf(id, salt);
  const sealed = await encryptDeviceRecovery(config, secret, prf);
  // Persist an explicit encrypted envelope only. The account identifier,
  // fingerprint, credential ID and salt are non-secret binding metadata; use
  // the authenticated ciphertext, never the recovery key or raw PRF bytes.
  const record: DeviceRecord = { version: 1, userId: config.userId, fingerprint: config.recoveryKeyFingerprint,
    credential: toBase64(id), salt: toBase64(salt), iv: sealed.iv, ciphertext: sealed.ciphertext };
  localStorage.setItem(keyName(config), JSON.stringify(record));
  if (!readRecord(config)) throw new Error('Your browser could not save device recovery.');
}

export async function recoverWithDevice(config: VaultConfigRecord): Promise<string> {
  const record = readRecord(config);
  if (!record || !supportsDeviceRecovery()) throw new Error('Device recovery is not set up on this browser.');
  const prf = await assertionPrf(fromBase64(record.credential), fromBase64(record.salt));
  const secret = await decryptDeviceRecovery(config, record, prf);
  await verifyRecoveryKeyForConfig(secret, config);
  return secret;
}
