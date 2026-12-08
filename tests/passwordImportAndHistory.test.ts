import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_IMPORT_FILE_BYTES,
  parseImportPayload,
  parseRfc4180Csv,
} from '../src/lib/vault/passwordImport';
import {
  buildUpdatedPasswordHistory,
  deletePasswordHistoryEntry,
  enforceHistoryPreferences,
} from '../src/lib/vault/passwordHistory';
import {
  createVaultKeyMaterial,
  decryptVaultItem,
  encryptVaultItem,
} from '../src/lib/crypto/vaultCrypto';
import type { VaultItem } from '../src/types/vault';

test('RFC 4180 CSV parser handles quoted commas, escaped quotes, embedded newlines, and UTF-8', () => {
  const csv = [
    'name,url,username,password,note',
    '"GitHub, Inc.",https://github.com,alice,"p@ss""word,1","Line 1',
    'Line 2 — Tokyo 日本"',
    'Notion,https://www.notion.so,alice@example.com,secret-notion,Simple note',
  ].join('\r\n');

  const rows = parseRfc4180Csv(csv);
  assert.equal(rows.length, 3);
  assert.equal(rows[1][0], 'GitHub, Inc.');
  assert.equal(rows[1][3], 'p@ss"word,1');
  assert.equal(rows[1][4], 'Line 1\nLine 2 — Tokyo 日本');
  assert.equal(rows[2][0], 'Notion');
});

test('Password importer supports Chrome, Firefox, Bitwarden CSV/JSON, 1Password, duplicates, and 10MB guard', () => {
  const existing: VaultItem[] = [
    {
      id: 'item-1',
      type: 'login',
      category: 'developer',
      collectionId: null,
      title: 'GitHub',
      accountName: 'Personal',
      username: 'alice',
      email: '',
      password: 'same-password-1',
      websiteUrl: 'https://github.com',
      notes: '',
      tags: [],
      customFields: [],
      favorite: false,
      trashedAt: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      passwordUpdatedAt: '2026-01-01T00:00:00.000Z',
      revision: 1,
    },
  ];

  // Google Chrome CSV
  const chromeCsv = [
    'name,url,username,password,note',
    'GitHub,https://github.com/login,alice,same-password-1,',
    'GitHub,https://github.com,alice,newer-password-2,rotated key',
    'SBI NetBanking,https://onlinesbi.sbi,alice_sbi,sbi-secret-3,Bank account',
  ].join('\n');

  const chromeParsed = parseImportPayload({
    source: 'google_chrome',
    content: chromeCsv,
    existingItems: existing,
  });
  assert.equal(chromeParsed.entries.length, 3);
  assert.equal(chromeParsed.entries[0].duplicateStatus, 'exact_duplicate');
  assert.equal(chromeParsed.entries[0].selected, false);
  assert.equal(chromeParsed.entries[1].duplicateStatus, 'same_account_different_password');
  assert.equal(chromeParsed.entries[2].item.brandId, 'sbi');

  // Firefox CSV
  const firefoxCsv = [
    '"url","username","password","httpRealm","formActionOrigin","guid"',
    '"https://discord.com","gamer#001","disc0rd-pass","","https://discord.com","{111}"',
  ].join('\n');
  const fxParsed = parseImportPayload({
    source: 'firefox',
    content: firefoxCsv,
    existingItems: [],
  });
  assert.equal(fxParsed.entries.length, 1);
  assert.equal(fxParsed.entries[0].item.brandId, 'discord');

  // Bitwarden unencrypted JSON with folders -> collections
  const bwJson = JSON.stringify({
    encrypted: false,
    folders: [{ id: 'f1', name: 'Work Tools' }],
    items: [
      {
        type: 1,
        name: 'Cloudflare',
        folderId: 'f1',
        login: {
          username: 'ops@example.com',
          password: 'cf-password-99',
          uris: [{ uri: 'https://dash.cloudflare.com' }],
        },
      },
    ],
  });
  const bwParsed = parseImportPayload({
    source: 'bitwarden_json',
    content: bwJson,
    existingItems: [],
  });
  assert.equal(bwParsed.collections.length, 1);
  assert.equal(bwParsed.collections[0].name, 'Work Tools');
  assert.equal(bwParsed.entries[0].item.collectionId, bwParsed.collections[0].id);

  // Encrypted Bitwarden JSON rejected cleanly
  assert.throws(
    () =>
      parseImportPayload({
        source: 'bitwarden_json',
        content: JSON.stringify({ encrypted: true, items: [] }),
        existingItems: [],
      }),
    /Encrypted Bitwarden JSON/
  );

  // 1Password CSV
  const onePasswordCsv = 'Title,Url,Username,Password,Notes\nStripe,https://dashboard.stripe.com,fin@corp.io,str1pe-key,Billing';
  const opParsed = parseImportPayload({
    source: 'onepassword_csv',
    content: onePasswordCsv,
    existingItems: [],
  });
  assert.equal(opParsed.entries[0].item.title, 'Stripe');

  // >10MB rejected cleanly
  const oversized = 'x'.repeat(MAX_IMPORT_FILE_BYTES + 10);
  assert.throws(
    () => parseImportPayload({ source: 'generic_csv', content: oversized, existingItems: [] }),
    /10 MB/
  );
});

test('Encrypted password history records previous passwords, honors limit, and stays encrypted inside AES-GCM ciphertext', async () => {
  const h1 = buildUpdatedPasswordHistory({
    previousPassword: 'old-password-1',
    nextPassword: 'new-password-2',
    existingHistory: [],
    enabled: true,
    limit: 2,
    changedAtIso: '2026-02-01T00:00:00.000Z',
  });
  assert.equal(h1.length, 1);
  assert.equal(h1[0].password, 'old-password-1');

  const h2 = buildUpdatedPasswordHistory({
    previousPassword: 'new-password-2',
    nextPassword: 'new-password-3',
    existingHistory: h1,
    enabled: true,
    limit: 2,
    changedAtIso: '2026-03-01T00:00:00.000Z',
  });
  const h3 = buildUpdatedPasswordHistory({
    previousPassword: 'new-password-3',
    nextPassword: 'new-password-4',
    existingHistory: h2,
    enabled: true,
    limit: 2,
    changedAtIso: '2026-04-01T00:00:00.000Z',
  });
  assert.equal(h3.length, 2);
  assert.equal(h3[0].password, 'new-password-3');
  assert.equal(h3[1].password, 'new-password-2');

  const pruned = deletePasswordHistoryEntry(h3, h3[0].id);
  assert.equal(pruned.length, 1);
  assert.equal(
    enforceHistoryPreferences(h3, { passwordHistoryEnabled: true, passwordHistoryLimit: 1 }).length,
    1
  );

  // Verify history stays inside ciphertext only
  const userId = '55555555-5555-4555-8555-555555555555';
  const { vek } = await createVaultKeyMaterial('vault-pass-history-test', userId);
  const item: VaultItem = {
    id: '66666666-6666-4666-8666-666666666666',
    type: 'login',
    category: 'email',
    collectionId: null,
    title: 'Gmail',
    accountName: '',
    username: 'a',
    email: 'a@gmail.com',
    password: 'new-password-4',
    passwordHistory: h3,
    websiteUrl: 'https://mail.google.com',
    notes: '',
    tags: [],
    customFields: [],
    favorite: false,
    trashedAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-04-01T00:00:00.000Z',
    passwordUpdatedAt: '2026-04-01T00:00:00.000Z',
    revision: 1,
  };
  const encrypted = await encryptVaultItem(vek, userId, item);
  assert.equal(JSON.stringify(encrypted).includes('new-password-3'), false);
  const decrypted = await decryptVaultItem(vek, encrypted);
  assert.equal(decrypted.passwordHistory?.length, 2);
});
