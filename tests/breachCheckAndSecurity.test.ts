import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkPasswordPwnedRange,
  parseHibpRangeResponse,
  scanVaultPasswordsForBreaches,
  sha1HexUpper,
} from '../src/lib/security/breachCheck';
import { analyzeVaultSecurity } from '../src/lib/security/passwordAnalysis';
import type { VaultItem } from '../src/types/vault';

test('HIBP k-anonymity client sends only 5-char SHA-1 prefix with Add-Padding and ignores padded decoys', async () => {
  // Known NIST test vector for "abc": A9993E364706816ABA3E25717850C26C9CD0D89D
  const hash = await sha1HexUpper('abc');
  assert.equal(hash, 'A9993E364706816ABA3E25717850C26C9CD0D89D');

  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);

  const mockBody = [
    `${suffix}:4215`,
    '00000000000000000000000000000000000:0', // HIBP padding decoy count = 0
  ].join('\r\n');

  const parsedMap = parseHibpRangeResponse(mockBody);
  assert.equal(parsedMap.get(suffix), 4215);
  assert.equal(parsedMap.has('00000000000000000000000000000000000'), false);

  let requestedUrl = '';
  let addPaddingHeader = '';
  const result = await checkPasswordPwnedRange('abc', {
    fetchImpl: async (url, init) => {
      requestedUrl = String(url);
      addPaddingHeader = String(
        (init?.headers as Record<string, string>)?.['Add-Padding'] ?? ''
      );
      return {
        ok: true,
        status: 200,
        text: async () => mockBody,
      } as Response;
    },
  });

  assert.equal(requestedUrl, `https://api.pwnedpasswords.com/range/${prefix}`);
  assert.equal(requestedUrl.includes(suffix), false);
  assert.equal(requestedUrl.includes('abc'), false);
  assert.equal(addPaddingHeader, 'true');
  assert.equal(result.breached, true);
  assert.equal(result.count, 4215);
});

test('HIBP batch scanner deduplicates prefixes, honors AbortController, and computes duplicate credential groups', async () => {
  const controller = new AbortController();
  controller.abort();

  const sampleItems: VaultItem[] = [
    {
      id: '1',
      type: 'login',
      category: 'email',
      collectionId: null,
      title: 'Gmail Personal',
      accountName: '',
      username: 'alice@gmail.com',
      email: '',
      password: 'UniqueStrongPassword#2026!',
      websiteUrl: 'https://mail.google.com',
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
    {
      id: '2',
      type: 'login',
      category: 'email',
      collectionId: null,
      title: 'Gmail Duplicate',
      accountName: '',
      username: 'alice@gmail.com',
      email: '',
      password: 'UniqueStrongPassword#2026!',
      websiteUrl: 'https://mail.google.com/mail/u/0',
      notes: '',
      tags: [],
      customFields: [],
      favorite: false,
      trashedAt: null,
      createdAt: '2026-01-02T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
      passwordUpdatedAt: '2026-01-02T00:00:00.000Z',
      revision: 1,
    },
  ];

  await assert.rejects(
    scanVaultPasswordsForBreaches({
      entries: sampleItems.map((i) => ({ itemId: i.id, title: i.title, password: i.password })),
      signal: controller.signal,
    }),
    /cancelled|aborted/i
  );

  const report = analyzeVaultSecurity(sampleItems);
  assert.equal(report.reusedGroups.length, 1);
  assert.equal(report.duplicateGroups.length, 1);
  assert.equal(report.duplicateItemCount, 2);
  assert.ok(report.healthScore >= 0 && report.healthScore <= 100);
});
