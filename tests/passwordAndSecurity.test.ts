import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_GENERATOR_OPTIONS,
  estimatePasswordStrength,
  generateSecret,
} from '../src/lib/crypto/passwordGenerator';
import { analyzeVaultSecurity } from '../src/lib/security/passwordAnalysis';
import { smartSearchVault } from '../src/lib/search/smartSearch';
import { sanitizeExternalUrl } from '../src/lib/security/validation';
import { createInteractivePreviewSeed } from '../src/lib/vault/previewSeed';

test('password generator produces exact lengths, respects ambiguous exclusion, and generates passphrases', () => {
  const pwd = generateSecret({
    ...DEFAULT_GENERATOR_OPTIONS,
    length: 28,
    excludeAmbiguous: true,
  });
  assert.equal(pwd.length, 28);
  assert.equal(/[0Oo1lI|]/.test(pwd), false);

  const phrase = generateSecret({
    ...DEFAULT_GENERATOR_OPTIONS,
    mode: 'passphrase',
    wordCount: 5,
    separator: '-',
    includeNumberInPassphrase: false,
  });
  assert.equal(phrase.split('-').length, 5);
});

test('password strength estimator distinguishes weak vs strong secrets', () => {
  const weak = estimatePasswordStrength('123456');
  const strong = estimatePasswordStrength('V9#qL2!mR8$zK4@pW7*n');
  assert.equal(weak.score <= 1, true);
  assert.equal(strong.score >= 3, true);
});

test('security analyzer detects weak, reused, and aging credentials without counting trash', () => {
  const { items } = createInteractivePreviewSeed();
  // Create a reused password and a trashed item
  const testItems = [
    ...items,
    {
      ...items[0],
      id: 'extra-reused-1',
      title: 'GitLab Mirror',
      password: items[1].password, // deliberately reused
    },
    {
      ...items[0],
      id: 'extra-trashed',
      title: 'Deleted Account',
      password: '123',
      trashedAt: '2026-12-01T00:00:00.000Z',
    },
  ];

  const report = analyzeVaultSecurity(testItems, new Date('2026-12-08T00:00:00.000Z'));
  assert.equal(report.trashedCount, 1);
  assert.equal(report.reusedGroups.length >= 1, true);
  assert.equal(report.oldItems.length >= 1, true);
  assert.equal(
    report.weakItems.some((w) => w.item.id === 'extra-trashed'),
    false
  );
});

test('smart local search handles natural-language queries', () => {
  const { items } = createInteractivePreviewSeed();

  assert.equal(smartSearchVault(items, 'Find my GitHub credentials')[0]?.item.title, 'GitHub');
  assert.equal(smartSearchVault(items, 'Show my Instagram password')[0]?.item.title, 'Instagram');
  assert.equal(
    smartSearchVault(items, 'Show my college email')[0]?.item.category,
    'college'
  );
  assert.equal(smartSearchVault(items, 'Find Wi-Fi passwords')[0]?.item.category, 'wifi');
  assert.equal(
    smartSearchVault(items, 'Show developer API keys')[0]?.item.category,
    'api_keys'
  );
  assert.equal(
    smartSearchVault(items, 'Find banking credentials')[0]?.item.category,
    'banking'
  );
  assert.equal(smartSearchVault(items, 'Show recently added passwords').length > 0, true);
});

test('URL sanitization blocks dangerous schemes and permits https/http', () => {
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,<script>'), null);
  assert.equal(sanitizeExternalUrl('https://github.com'), 'https://github.com/');
  assert.equal(sanitizeExternalUrl('github.com'), 'https://github.com/');
});

test('Supabase migration enables RLS and user ownership policies on all user tables', () => {
  const sqlPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20260101000001_lok_initial_schema.sql'
  );
  const sql = fs.readFileSync(sqlPath, 'utf8');

  const tables = [
    'user_profiles',
    'vault_configs',
    'vault_items',
    'vault_collections',
    'user_preferences',
    'security_events',
  ];

  for (const tbl of tables) {
    assert.match(sql, new RegExp(`alter table public\\.${tbl} enable row level security`, 'i'));
    assert.match(sql, new RegExp(`on public\\.${tbl}`, 'i'));
  }

  assert.match(sql, /auth\.uid\(\)/i);
  assert.match(sql, /prevent_ownership_transfer/i);
  assert.match(sql, /to authenticated/i);
});
