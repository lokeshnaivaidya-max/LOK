import { execFileSync } from 'node:child_process';
import path from 'node:path';
import {
  PRODUCTION_ORIGIN,
  PUBLIC_INDEXABLE_ROUTES,
  getRouteSeoMetadata,
  type PublicIndexableRoute,
} from '../src/lib/seo/seoMetadata';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function detectChangedPublicRoutes(): PublicIndexableRoute[] {
  try {
    const changed = execFileSync('git', ['diff', '--name-only', 'HEAD~1', 'HEAD'], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (changed.length === 0) return [];

    const matched: PublicIndexableRoute[] = [];
    for (const route of PUBLIC_INDEXABLE_ROUTES) {
      const spec = getRouteSeoMetadata(route);
      if (spec.sourceFiles.some((f) => changed.includes(f))) {
        matched.push(route);
      }
    }
    return matched;
  } catch {
    return [];
  }
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const submitAll = args.includes('--all');

  const routes = submitAll ? [...PUBLIC_INDEXABLE_ROUTES] : detectChangedPublicRoutes();
  if (routes.length === 0) {
    console.log('[lok-indexnow] No public route source changes detected since HEAD~1. Skipping submission.');
    return;
  }

  const urls = routes.map((r) => `${PRODUCTION_ORIGIN}${r}`);
  const indexNowKey = (process.env.INDEXNOW_KEY || '').trim();
  const endpoint = (process.env.INDEXNOW_ENDPOINT || 'https://api.indexnow.org/indexnow').trim();

  if (dryRun || !indexNowKey) {
    console.log(
      `[lok-indexnow] ${dryRun ? 'Dry-run' : 'INDEXNOW_KEY unset — previewing'} URLs:`,
      urls
    );
    return;
  }

  if (!/^[a-zA-Z0-9-]{8,128}$/.test(indexNowKey)) {
    throw new Error('INDEXNOW_KEY must be 8-128 alphanumeric or hyphen characters.');
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: new URL(PRODUCTION_ORIGIN).hostname,
      key: indexNowKey,
      keyLocation: `${PRODUCTION_ORIGIN}/${indexNowKey}.txt`,
      urlList: urls,
    }),
  });

  if (!res.ok) {
    throw new Error(`IndexNow submission failed with HTTP ${res.status}`);
  }

  console.log(`[lok-indexnow] Submitted ${urls.length} updated public URL(s) (HTTP ${res.status}).`);
}

main().catch((err) => {
  console.error('[lok-indexnow] Error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
