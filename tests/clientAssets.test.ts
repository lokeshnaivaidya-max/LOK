import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { checkClientAssets } from '../scripts/check-client-assets';

test('browser build rejects leaked values without printing credentials', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'lok-assets-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const key = 'LOK_OTP_HMAC_SECRET';
  const previous = process.env[key];
  t.after(() => {
    if (previous === undefined) delete process.env[key];
    else process.env[key] = previous;
  });
  const fixture = 'test-only-value-for-asset-check';
  process.env[key] = fixture;
  writeFileSync(join(dir, 'app.js'), 'const publicRoute = "/help";');
  assert.doesNotThrow(() => checkClientAssets(dir));
  for (const [file, contents] of [
    ['index.html', fixture],
    ['bundle.js', 'ghp_' + 'a'.repeat(36)],
    ['sitemap.xml', 'sb_secret_' + 'x'.repeat(18)],
    ['chunk.js.map', '{}'],
  ]) {
    const path = join(dir, file);
    writeFileSync(path, contents);
    assert.throws(() => checkClientAssets(dir), (error: Error) =>
      error.message.includes('Deployment stopped') && !error.message.includes(contents)
    );
    rmSync(path);
  }
});
