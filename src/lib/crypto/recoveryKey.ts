import type { VaultConfigRecord } from '../../types/vault';
import {
  VaultUnlockError,
  fromBase64,
  getRandomBytes,
  getSubtle,
  toBase64,
  unlockVaultKey,
  unwrapVekExtractableWithPassphrase,
  utf8Encode,
  wrapVekWithPassphrase,
} from './vaultCrypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const RECOVERY_KEY_BYTES = 32; // 256-bit cryptographically random key

function encodeBase32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < bytes.length; i += 1) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(cleanBase32: string): Uint8Array<ArrayBuffer> {
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < cleanBase32.length; i += 1) {
    const ch = cleanBase32[i];
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) {
      throw new VaultUnlockError('Recovery key contains invalid characters.');
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  const buffer = new ArrayBuffer(bytes.length);
  const out = new Uint8Array(buffer);
  out.set(bytes);
  return out;
}

export function formatRecoveryKey(rawBytes: Uint8Array): string {
  if (rawBytes.length !== RECOVERY_KEY_BYTES) {
    throw new Error('Recovery key must contain 256 bits (32 bytes) of entropy.');
  }
  const b32 = encodeBase32(rawBytes);
  const groups = b32.match(/.{1,4}/g) ?? [b32];
  return `LOK-${groups.join('-')}`;
}

export function generatePersonalRecoveryKey(): string {
  return formatRecoveryKey(getRandomBytes(RECOVERY_KEY_BYTES));
}

export function parseRecoveryKey(input: string): Uint8Array<ArrayBuffer> {
  const cleaned = input.trim().toUpperCase().replace(/^LOK[\s-]*/, '').replace(/[\s-]+/g, '');
  if (!cleaned || cleaned.length !== 52) {
    throw new VaultUnlockError(
      'Invalid recovery key format. Enter the complete 52-character LOK personal recovery key.'
    );
  }
  const decoded = decodeBase32(cleaned);
  if (decoded.length !== RECOVERY_KEY_BYTES) {
    throw new VaultUnlockError('Invalid recovery key length.');
  }
  return decoded;
}

export async function computeRecoveryKeyFingerprint(recoveryKey: string): Promise<string> {
  const keyBytes = parseRecoveryKey(recoveryKey);
  const digest = new Uint8Array(await getSubtle().digest('SHA-256', keyBytes));
  return Array.from(digest.slice(0, 6))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(':');
}

export function buildRecoveryWrapAad(
  userId: string,
  configId: string,
  recoveryKeyVersion: number
): Uint8Array<ArrayBuffer> {
  return utf8Encode(`lok:recovery-wrap:v${recoveryKeyVersion}:${userId}:${configId}`);
}

export async function deriveRecoveryKek(
  recoveryKey: string,
  saltBase64: string,
  userId: string
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const rawBytes = parseRecoveryKey(recoveryKey);
  const hkdfKey = await subtle.importKey('raw', rawBytes, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: fromBase64(saltBase64),
      info: utf8Encode(`lok:recovery-kek:v1:${userId}`),
    },
    hkdfKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['wrapKey', 'unwrapKey']
  );
}

export async function wrapExtractableVekWithRecoveryKey(
  extractableVek: CryptoKey,
  config: VaultConfigRecord
): Promise<{ config: VaultConfigRecord; recoveryKey: string }> {
  const subtle = getSubtle();
  const recoveryKey = generatePersonalRecoveryKey();
  const recoveryKdfSalt = toBase64(getRandomBytes(16));
  const recoveryWrapIvBytes = getRandomBytes(12);
  const nextVersion = (config.recoveryKeyVersion ?? 0) + 1;

  const recoveryKek = await deriveRecoveryKek(recoveryKey, recoveryKdfSalt, config.userId);
  const aad = buildRecoveryWrapAad(config.userId, config.id, nextVersion);
  const wrapped = await subtle.wrapKey('raw', extractableVek, recoveryKek, {
    name: 'AES-GCM',
    iv: recoveryWrapIvBytes,
    additionalData: aad,
  });

  const fingerprint = await computeRecoveryKeyFingerprint(recoveryKey);
  const now = new Date().toISOString();

  return {
    recoveryKey,
    config: {
      ...config,
      recoveryWrappedVek: toBase64(new Uint8Array(wrapped)),
      recoveryWrapIv: toBase64(recoveryWrapIvBytes),
      recoveryKdfSalt,
      recoveryKeyFingerprint: fingerprint,
      recoveryKeyVersion: nextVersion,
      recoveryEnabledAt: config.recoveryEnabledAt || now,
      recoveryRotatedAt: now,
      updatedAt: now,
    },
  };
}

export async function enrollOrRotateRecoveryKey(
  currentPassphrase: string,
  config: VaultConfigRecord
): Promise<{ config: VaultConfigRecord; recoveryKey: string; vek: CryptoKey }> {
  const transientVek = await unwrapVekExtractableWithPassphrase(currentPassphrase, config);
  const { config: updatedConfig, recoveryKey } = await wrapExtractableVekWithRecoveryKey(
    transientVek,
    config
  );
  const sessionVek = await unlockVaultKey(currentPassphrase, updatedConfig);
  return { config: updatedConfig, recoveryKey, vek: sessionVek };
}

export async function revokeRecoveryKey(
  currentPassphrase: string,
  config: VaultConfigRecord
): Promise<{ config: VaultConfigRecord; vek: CryptoKey }> {
  // Verify current passphrase cryptographically before revoking recovery material
  const sessionVek = await unlockVaultKey(currentPassphrase, config);
  const now = new Date().toISOString();
  const updatedConfig: VaultConfigRecord = {
    ...config,
    recoveryWrappedVek: null,
    recoveryWrapIv: null,
    recoveryKdfSalt: null,
    recoveryKeyFingerprint: null,
    recoveryKeyVersion: 0,
    recoveryEnabledAt: null,
    recoveryRotatedAt: now,
    updatedAt: now,
  };
  return { config: updatedConfig, vek: sessionVek };
}

async function unwrapVekWithRecoveryKeyInternal(
  recoveryKey: string,
  config: VaultConfigRecord,
  extractable: boolean
): Promise<CryptoKey> {
  if (
    !config.recoveryWrappedVek ||
    !config.recoveryWrapIv ||
    !config.recoveryKdfSalt ||
    !config.recoveryKeyVersion
  ) {
    throw new VaultUnlockError('A Personal Recovery Key is not configured for this vault.');
  }

  const subtle = getSubtle();
  const kek = await deriveRecoveryKek(recoveryKey, config.recoveryKdfSalt, config.userId);
  const aad = buildRecoveryWrapAad(config.userId, config.id, config.recoveryKeyVersion);

  try {
    return await subtle.unwrapKey(
      'raw',
      fromBase64(config.recoveryWrappedVek),
      kek,
      {
        name: 'AES-GCM',
        iv: fromBase64(config.recoveryWrapIv),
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
    throw new VaultUnlockError('Recovery key could not verify or unwrap your vault key.');
  }
}

export async function verifyRecoveryKeyForConfig(
  recoveryKey: string,
  config: VaultConfigRecord
): Promise<boolean> {
  await unwrapVekWithRecoveryKeyInternal(recoveryKey, config, false);
  return true;
}

export async function recoverVaultWithRecoveryKey(
  recoveryKey: string,
  newPassphrase: string,
  config: VaultConfigRecord
): Promise<{ config: VaultConfigRecord; vek: CryptoKey }> {
  const transientVek = await unwrapVekWithRecoveryKeyInternal(recoveryKey, config, true);
  const rewrappedConfig = await wrapVekWithPassphrase(transientVek, newPassphrase, config);
  const sessionVek = await unlockVaultKey(newPassphrase, rewrappedConfig);
  return { config: rewrappedConfig, vek: sessionVek };
}

// Read the saved kit as plain text only, never render or execute supplied HTML.
export function extractRecoveryKeyFromKit(contents: string): string {
  if (contents.length > 100_000) throw new Error('Recovery Kit file is too large.');
  const keys = [...new Set(contents.match(/\bLOK-(?:[A-Z2-7]{4}-){12}[A-Z2-7]{4}\b/gi) ?? [])];
  if (keys.length !== 1) throw new Error('Choose your saved LOK Recovery Kit or paste the complete recovery key.');
  return formatRecoveryKey(parseRecoveryKey(keys[0]));
}
export function buildRecoveryKitText(opts: { accountEmail?: string; recoveryKey: string; fingerprint: string }): string {
  return [
    'L.O.K — Recovery Kit', 'Keep this file private and offline. It contains your actual recovery key.',
    'Account: ' + (opts.accountEmail || 'Your LOK account'), 'Key ID: ' + opts.fingerprint,
    '', opts.recoveryKey, '',
    'Forgot your vault passphrase? Sign in, choose Forgot your passphrase, verify your email, then upload this file or paste the key.',
    'Never email or share this file. Keep a copy in a secure physical location or encrypted external storage.',
    'If both your passphrase and recovery key are lost, LOK cannot decrypt your vault.',
  ].join('\n');
}

function escapeKitHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildPrintableRecoveryKitHtml(opts: {
  accountEmail: string;
  accountName: string;
  recoveryKey: string;
  fingerprint: string;
  generatedAtIso?: string;
  logoSrc?: string;
}): string {
  const generated = (opts.generatedAtIso || new Date().toISOString())
    .replace('T', ' ')
    .slice(0, 19);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>LOK Personal Recovery Kit — Keep Offline</title>
    <style>
      body {
        margin: 0;
        padding: 36px 20px;
        background: #F5F5F5;
        color: #090909;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        line-height: 1.6;
      }
      .sheet {
        max-width: 680px;
        margin: 0 auto;
        background: #FFFFFF;
        border-top: 3px solid #090909;
        border-bottom: 1px solid #DEDEDE;
        padding: 36px 36px 32px;
      }
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-bottom: 1px solid #DEDEDE;
        padding-bottom: 20px;
      }
      .kicker {
        font-size: 11px;
        letter-spacing: 0.16em;
        text-transform: uppercase;
        color: #333333;
        font-weight: 700;
      }
      h1 {
        margin: 18px 0 8px;
        font-family: Georgia, "Times New Roman", serif;
        font-size: 32px;
        font-weight: 400;
        line-height: 1.1;
      }
      .meta {
        border-top: 1px solid #DEDEDE;
        border-bottom: 1px solid #DEDEDE;
        margin: 22px 0;
      }
      .meta-row {
        display: flex;
        justify-content: space-between;
        gap: 16px;
        padding: 10px 0;
        border-bottom: 1px solid #DEDEDE;
        font-size: 13px;
      }
      .meta-row:last-child { border-bottom: 0; }
      .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
      .key-box {
        background: #EEEEEE;
        border-radius: 8px;
        padding: 20px 22px;
        margin: 22px 0;
      }
      .key-value {
        margin-top: 8px;
        font-size: 17px;
        font-weight: 700;
        letter-spacing: 0.06em;
        word-break: break-all;
        color: #090909;
      }
      .warning {
        background: #F1F1F1;
        border-radius: 8px;
        padding: 16px 18px;
        margin: 22px 0;
        font-size: 13px;
      }
      ol { padding-left: 20px; font-size: 13px; color: #090909; }
      li { margin-bottom: 8px; }
      .footer {
        margin-top: 26px;
        padding-top: 16px;
        border-top: 1px solid #DEDEDE;
        font-size: 12px;
        color: #535353;
      }
      @media print {
        body { background: #FFFFFF; padding: 0; }
        .sheet { border-bottom: 0; padding: 12px 0; }
      }
    </style>
  </head>
  <body>
    <main class="sheet">
      <header class="header">
        <div style="font:400 36px Georgia,serif;letter-spacing:0.08em">L.O.K</div>
        <div class="kicker">PERSONAL RECOVERY KIT</div>
      </header>

      <h1>Keep this sheet offline.</h1>
      <p style="font-size:14px;color:#535353;margin-top:0;">
        Your Personal Recovery Key unwraps your encrypted Vault Encryption Key locally inside your browser if you forget your vault passphrase—preserving every stored credential and collection.
      </p>

      <div class="meta">
        <div class="meta-row">
          <span style="color:#535353;">Account holder</span>
          <strong>${escapeKitHtml(opts.accountName)}</strong>
        </div>
        <div class="meta-row">
          <span style="color:#535353;">Account email</span>
          <span class="mono">${escapeKitHtml(opts.accountEmail || 'OAuth Account')}</span>
        </div>
        <div class="meta-row">
          <span style="color:#535353;">Key fingerprint</span>
          <span class="mono">${escapeKitHtml(opts.fingerprint)}</span>
        </div>
        <div class="meta-row">
          <span style="color:#535353;">Generated (UTC)</span>
          <span class="mono">${escapeKitHtml(generated)} UTC</span>
        </div>
      </div>

      <section class="key-box">
        <div class="kicker">Personal Vault Recovery Key (256-bit)</div>
        <div class="key-value mono">${escapeKitHtml(opts.recoveryKey)}</div>
      </section>

      <div class="warning">
        <strong>Store this document offline in a secure physical or encrypted location.</strong><br />
        LOK does not store or have access to your Personal Recovery Key. Anyone holding this key and access to your OAuth sign-in can recover your vault key. Never email this document or upload it to unencrypted cloud folders.
      </div>

      <section>
        <h2 style="font-size:14px;margin:0 0 8px;">How recovery works</h2>
        <ol>
          <li>Sign in to <strong>https://lok-snowy.vercel.app/auth</strong> using your Google or GitHub account.</li>
          <li>Select <strong>Forgot your passphrase?</strong> on the vault unlock screen.</li>
          <li>Verify the 6-digit security code sent to your account email (and two-factor code if enabled).</li>
          <li>Upload your saved Recovery Kit file or enter the Personal Recovery Key above, then choose a new vault passphrase.</li>
        </ol>
      </section>

      <footer class="footer">
        LOK — Lock. Organize. Keep. · https://lok-snowy.vercel.app · Support: lokvaultsafe@gmail.com
      </footer>
    </main>
  </body>
</html>`;
}
