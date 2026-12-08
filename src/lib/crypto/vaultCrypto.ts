import type {
  CustomCollection,
  EncryptedBackupFile,
  EncryptedCollectionRecord,
  EncryptedVaultRecord,
  VaultConfigRecord,
  VaultItem,
} from '../../types/vault';

export const ENCRYPTION_VERSION = 1;
export const PBKDF2_ITERATIONS = 600_000;
export const KDF_ALGORITHM = 'PBKDF2-SHA256' as const;

export class VaultUnlockError extends Error {
  constructor(message = 'Incorrect passphrase or vault payload could not be verified.') {
    super(message);
    this.name = 'VaultUnlockError';
  }
}

export class CiphertextIntegrityError extends Error {
  constructor(message = 'Encrypted record failed authentication check.') {
    super(message);
    this.name = 'CiphertextIntegrityError';
  }
}

function getSubtle(): SubtleCrypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle) {
    throw new Error('Web Crypto API is unavailable in this environment.');
  }
  return cryptoObj.subtle;
}

export function getRandomBytes(length: number): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(length);
  const bytes = new Uint8Array(buffer);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function utf8Encode(text: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(text);
  const buffer = new ArrayBuffer(encoded.byteLength);
  const view = new Uint8Array(buffer);
  view.set(encoded);
  return view;
}

function utf8Decode(bytes: ArrayBuffer): string {
  return new TextDecoder().decode(bytes);
}

export function buildKeyWrapAad(userId: string, configId: string, version: number): Uint8Array<ArrayBuffer> {
  return utf8Encode(`lok:wrap:v${version}:${userId}:${configId}`);
}

export function buildRecordAad(
  userId: string,
  recordType: 'item' | 'collection',
  recordId: string,
  version: number
): Uint8Array<ArrayBuffer> {
  return utf8Encode(`lok:record:v${version}:${userId}:${recordType}:${recordId}`);
}

export async function deriveKekFromPassphrase(
  passphrase: string,
  saltBase64: string,
  iterations: number = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  if (!passphrase || passphrase.length < 8) {
    throw new Error('Vault passphrase must be at least 8 characters.');
  }
  const subtle = getSubtle();
  const baseKey = await subtle.importKey('raw', utf8Encode(passphrase), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: fromBase64(saltBase64),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['wrapKey', 'unwrapKey']
  );
}

async function deriveBackupKey(
  passphrase: string,
  saltBase64: string,
  iterations: number = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  if (!passphrase || passphrase.length < 8) {
    throw new Error('Backup passphrase must be at least 8 characters.');
  }
  const subtle = getSubtle();
  const baseKey = await subtle.importKey('raw', utf8Encode(passphrase), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: fromBase64(saltBase64),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function createVaultKeyMaterial(
  passphrase: string,
  userId: string,
  configId: string = globalThis.crypto.randomUUID(),
  iterations: number = PBKDF2_ITERATIONS
): Promise<{ config: VaultConfigRecord; vek: CryptoKey }> {
  const subtle = getSubtle();
  const saltBase64 = toBase64(getRandomBytes(16));
  const wrapIvBytes = getRandomBytes(12);
  const kek = await deriveKekFromPassphrase(passphrase, saltBase64, iterations);

  const extractableVek = await subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );

  const aad = buildKeyWrapAad(userId, configId, ENCRYPTION_VERSION);
  const wrappedBuffer = await subtle.wrapKey('raw', extractableVek, kek, {
    name: 'AES-GCM',
    iv: wrapIvBytes,
    additionalData: aad,
  });

  const now = new Date().toISOString();
  const config: VaultConfigRecord = {
    id: configId,
    userId,
    kdfAlgorithm: KDF_ALGORITHM,
    kdfIterations: iterations,
    kdfSalt: saltBase64,
    wrappedVek: toBase64(new Uint8Array(wrappedBuffer)),
    wrapIv: toBase64(wrapIvBytes),
    encryptionVersion: ENCRYPTION_VERSION,
    createdAt: now,
    updatedAt: now,
  };

  // Re-unwrap as non-extractable for active in-memory session use
  const sessionVek = await unlockVaultKey(passphrase, config);
  return { config, vek: sessionVek };
}

async function unwrapVekInternal(
  passphrase: string,
  config: VaultConfigRecord,
  extractable: boolean
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const kek = await deriveKekFromPassphrase(passphrase, config.kdfSalt, config.kdfIterations);
  const aad = buildKeyWrapAad(config.userId, config.id, config.encryptionVersion);

  try {
    return await subtle.unwrapKey(
      'raw',
      fromBase64(config.wrappedVek),
      kek,
      {
        name: 'AES-GCM',
        iv: fromBase64(config.wrapIv),
        additionalData: aad,
      },
      {
        name: 'AES-GCM',
        length: 256,
      },
      extractable,
      ['encrypt', 'decrypt']
    );
  } catch {
    throw new VaultUnlockError();
  }
}

export async function unwrapVekExtractableWithPassphrase(
  passphrase: string,
  config: VaultConfigRecord
): Promise<CryptoKey> {
  return unwrapVekInternal(passphrase, config, true);
}

export async function wrapVekWithPassphrase(
  extractableVek: CryptoKey,
  newPassphrase: string,
  config: VaultConfigRecord
): Promise<VaultConfigRecord> {
  const subtle = getSubtle();
  const newSalt = toBase64(getRandomBytes(16));
  const newWrapIv = getRandomBytes(12);
  const newKek = await deriveKekFromPassphrase(newPassphrase, newSalt, config.kdfIterations);
  const aad = buildKeyWrapAad(config.userId, config.id, config.encryptionVersion);

  const rewrapped = await subtle.wrapKey('raw', extractableVek, newKek, {
    name: 'AES-GCM',
    iv: newWrapIv,
    additionalData: aad,
  });

  return {
    ...config,
    kdfSalt: newSalt,
    wrappedVek: toBase64(new Uint8Array(rewrapped)),
    wrapIv: toBase64(newWrapIv),
    updatedAt: new Date().toISOString(),
  };
}

export async function unlockVaultKey(
  passphrase: string,
  config: VaultConfigRecord
): Promise<CryptoKey> {
  return unwrapVekInternal(passphrase, config, false);
}

export async function rotateVaultPassphrase(
  currentPassphrase: string,
  newPassphrase: string,
  config: VaultConfigRecord
): Promise<{ config: VaultConfigRecord; vek: CryptoKey }> {
  const transientVek = await unwrapVekInternal(currentPassphrase, config, true);
  const updatedConfig = await wrapVekWithPassphrase(transientVek, newPassphrase, config);
  const sessionVek = await unlockVaultKey(newPassphrase, updatedConfig);
  return { config: updatedConfig, vek: sessionVek };
}

export async function encryptRecordPayload<T extends object>(
  vek: CryptoKey,
  userId: string,
  recordType: 'item' | 'collection',
  recordId: string,
  payload: T,
  version: number = ENCRYPTION_VERSION
): Promise<{ ciphertext: string; iv: string; encryptionVersion: number }> {
  const subtle = getSubtle();
  const iv = getRandomBytes(12);
  const aad = buildRecordAad(userId, recordType, recordId, version);
  const plaintext = utf8Encode(JSON.stringify(payload));

  const encrypted = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: aad,
    },
    vek,
    plaintext
  );

  return {
    ciphertext: toBase64(new Uint8Array(encrypted)),
    iv: toBase64(iv),
    encryptionVersion: version,
  };
}

export async function decryptRecordPayload<T>(
  vek: CryptoKey,
  userId: string,
  recordType: 'item' | 'collection',
  recordId: string,
  ciphertextBase64: string,
  ivBase64: string,
  version: number = ENCRYPTION_VERSION
): Promise<T> {
  const subtle = getSubtle();
  const aad = buildRecordAad(userId, recordType, recordId, version);

  try {
    const decrypted = await subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: fromBase64(ivBase64),
        additionalData: aad,
      },
      vek,
      fromBase64(ciphertextBase64)
    );
    return JSON.parse(utf8Decode(decrypted)) as T;
  } catch {
    throw new CiphertextIntegrityError();
  }
}

export async function encryptVaultItem(
  vek: CryptoKey,
  userId: string,
  item: VaultItem
): Promise<EncryptedVaultRecord> {
  const { ciphertext, iv, encryptionVersion } = await encryptRecordPayload(
    vek,
    userId,
    'item',
    item.id,
    item
  );
  return {
    id: item.id,
    userId,
    ciphertext,
    iv,
    encryptionVersion,
    revision: item.revision,
    deletedAt: item.trashedAt,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export async function decryptVaultItem(
  vek: CryptoKey,
  record: EncryptedVaultRecord
): Promise<VaultItem> {
  return decryptRecordPayload<VaultItem>(
    vek,
    record.userId,
    'item',
    record.id,
    record.ciphertext,
    record.iv,
    record.encryptionVersion
  );
}

export async function encryptVaultCollection(
  vek: CryptoKey,
  userId: string,
  collection: CustomCollection
): Promise<EncryptedCollectionRecord> {
  const { ciphertext, iv, encryptionVersion } = await encryptRecordPayload(
    vek,
    userId,
    'collection',
    collection.id,
    collection
  );
  return {
    id: collection.id,
    userId,
    ciphertext,
    iv,
    encryptionVersion,
    revision: collection.revision,
    deletedAt: null,
    createdAt: collection.createdAt,
    updatedAt: collection.updatedAt,
  };
}

export async function decryptVaultCollection(
  vek: CryptoKey,
  record: EncryptedCollectionRecord
): Promise<CustomCollection> {
  return decryptRecordPayload<CustomCollection>(
    vek,
    record.userId,
    'collection',
    record.id,
    record.ciphertext,
    record.iv,
    record.encryptionVersion
  );
}

export async function exportEncryptedBackup(
  items: VaultItem[],
  collections: CustomCollection[],
  backupPassphrase: string,
  iterations: number = PBKDF2_ITERATIONS
): Promise<EncryptedBackupFile> {
  const subtle = getSubtle();
  const salt = toBase64(getRandomBytes(16));
  const iv = getRandomBytes(12);
  const key = await deriveBackupKey(backupPassphrase, salt, iterations);
  const aad = utf8Encode('lok:backup:v1');

  const payload = JSON.stringify({
    items,
    collections,
    exportedAt: new Date().toISOString(),
  });

  const encrypted = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: aad,
    },
    key,
    utf8Encode(payload)
  );

  return {
    format: 'lok-encrypted-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    kdf: KDF_ALGORITHM,
    iterations,
    salt,
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encrypted)),
  };
}

export async function importEncryptedBackup(
  backup: EncryptedBackupFile,
  backupPassphrase: string
): Promise<{ items: VaultItem[]; collections: CustomCollection[] }> {
  if (
    !backup ||
    backup.format !== 'lok-encrypted-backup' ||
    backup.version !== 1 ||
    !backup.salt ||
    !backup.iv ||
    !backup.ciphertext
  ) {
    throw new Error('Invalid LOK encrypted backup file format.');
  }
  const subtle = getSubtle();
  const key = await deriveBackupKey(backupPassphrase, backup.salt, backup.iterations);
  const aad = utf8Encode('lok:backup:v1');

  try {
    const decrypted = await subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: fromBase64(backup.iv),
        additionalData: aad,
      },
      key,
      fromBase64(backup.ciphertext)
    );
    const parsed = JSON.parse(utf8Decode(decrypted)) as {
      items?: VaultItem[];
      collections?: CustomCollection[];
    };
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      collections: Array.isArray(parsed.collections) ? parsed.collections : [],
    };
  } catch {
    throw new VaultUnlockError('Incorrect backup passphrase or backup file has been altered.');
  }
}

export async function generateCipherPreview(
  plaintext: string,
  aadLabel: string = 'lok:preview:v1'
): Promise<{ iv: string; ciphertext: string; keyFingerprint: string }> {
  const subtle = getSubtle();
  const key = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const iv = getRandomBytes(12);
  const encrypted = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: utf8Encode(aadLabel),
    },
    key,
    utf8Encode(plaintext)
  );
  const rawKey = new Uint8Array(await subtle.exportKey('raw', key));
  const digest = new Uint8Array(await subtle.digest('SHA-256', rawKey));
  return {
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encrypted)),
    keyFingerprint: Array.from(digest.slice(0, 6))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join(':'),
  };
}
