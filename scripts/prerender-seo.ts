import { checkClientAssets } from './check-client-assets';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  NON_INDEXABLE_ROUTES,
  PUBLIC_INDEXABLE_ROUTES,
  getRouteSeoMetadata,
  type PublicIndexableRoute,
} from '../src/lib/seo/seoMetadata';
import {
  generateLlmsTxt,
  generateRobotsTxt,
  generateSitemapXml,
  injectRouteMetadataIntoHtml,
  renderNotFoundBodyHtml,
  renderPublicRouteBodyHtml,
} from '../src/lib/seo/seoGenerators';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

function resolveGitLastMod(files: string[], fallbackDate: string): string {
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cI', '--', ...files], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (out && /^\d{4}-\d{2}-\d{2}/.test(out)) {
      return out.slice(0, 10);
    }
  } catch {
    // Git metadata unavailable in non-git build environments; fall back cleanly.
  }
  return fallbackDate;
}

function writeFileEnsuringDir(filePath: string, content: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function main() {
  const distIndexPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(distIndexPath)) {
    throw new Error('dist/index.html not found. Run vite build before prerender-seo.');
  }

  const templateHtml = fs.readFileSync(distIndexPath, 'utf8');
  const isPreviewDeployment =
    Boolean(process.env.VERCEL_ENV) && process.env.VERCEL_ENV !== 'production';
  const googleVerify = (process.env.VITE_GOOGLE_SITE_VERIFICATION || '').trim();
  const bingVerify = (process.env.VITE_BING_SITE_VERIFICATION || '').trim();
  const fallbackDate = new Date().toISOString().slice(0, 10);

  const assetsDir = path.join(DIST_DIR, 'assets');
  const preloadFontUrls: string[] = [];
  if (fs.existsSync(assetsDir)) {
    const assetFiles = fs.readdirSync(assetsDir);
    const desiredFontPatterns = [
      /^cinzel-latin-600-normal-.*\.woff2$/,
      /^lato-latin-400-normal-.*\.woff2$/,
      /^lato-latin-700-normal-.*\.woff2$/,
    ];
    for (const pattern of desiredFontPatterns) {
      const match = assetFiles.find((file) => pattern.test(file));
      if (match) {
        preloadFontUrls.push(`/assets/${match}`);
      }
    }
  }

  // 1. Prerender all public indexable routes
  const lastmodMap: Partial<Record<PublicIndexableRoute, string>> = {};
  for (const route of PUBLIC_INDEXABLE_ROUTES) {
    const spec = getRouteSeoMetadata(route);
    lastmodMap[route] = resolveGitLastMod([...spec.sourceFiles, 'src/lib/seo/seoGenerators.ts', 'src/lib/seo/seoMetadata.ts'], fallbackDate);
    const routeHtml = injectRouteMetadataIntoHtml(templateHtml, route, {
      googleSiteVerification: googleVerify,
      bingSiteVerification: bingVerify,
      forceNoIndex: isPreviewDeployment,
      bodyHtml: renderPublicRouteBodyHtml(route),
      preloadFontUrls,
    });

    const outPath =
      route === '/'
        ? path.join(DIST_DIR, 'index.html')
        : path.join(DIST_DIR, route.slice(1), 'index.html');
    writeFileEnsuringDir(outPath, routeHtml);
  }

  // 2. Emit noindex/nofollow HTML shells for private & utility routes (zero private data)
  for (const route of NON_INDEXABLE_ROUTES) {
    if (route === '/not-found') continue;
    const shellHtml = injectRouteMetadataIntoHtml(templateHtml, route, {
      forceNoIndex: true,
    });
    const outPath = path.join(DIST_DIR, route.slice(1), 'index.html');
    writeFileEnsuringDir(outPath, shellHtml);
  }

  // 3. Emit genuine 404.html with noindex + custom 404 HTML content
  const notFoundHtml = injectRouteMetadataIntoHtml(templateHtml, '/not-found', {
    forceNoIndex: true,
    bodyHtml: renderNotFoundBodyHtml(),
  });
  writeFileEnsuringDir(path.join(DIST_DIR, '404.html'), notFoundHtml);

  // 4. Generate sitemap.xml, robots.txt, llms.txt in both dist/ and public/
  const sitemapXml = generateSitemapXml(lastmodMap, fallbackDate);
  const robotsTxt = generateRobotsTxt(isPreviewDeployment);
  const llmsTxt = generateLlmsTxt();

  writeFileEnsuringDir(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml);
  writeFileEnsuringDir(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemapXml);

  writeFileEnsuringDir(path.join(DIST_DIR, 'robots.txt'), robotsTxt);
  writeFileEnsuringDir(path.join(PUBLIC_DIR, 'robots.txt'), robotsTxt);

  writeFileEnsuringDir(path.join(DIST_DIR, 'llms.txt'), llmsTxt);
  writeFileEnsuringDir(path.join(PUBLIC_DIR, 'llms.txt'), llmsTxt);

  // 5. Optional IndexNow ownership verification file (<INDEXNOW_KEY>.txt)
  const indexNowKey = (process.env.INDEXNOW_KEY || '').trim();
  if (indexNowKey && /^[a-zA-Z0-9-]{8,128}$/.test(indexNowKey)) {
    writeFileEnsuringDir(path.join(DIST_DIR, `${indexNowKey}.txt`), indexNowKey);
  }

  console.log(
    `[lok-seo] Prerendered ${PUBLIC_INDEXABLE_ROUTES.length} public pages, ${NON_INDEXABLE_ROUTES.length - 1} noindex shells, 404.html, sitemap.xml, robots.txt, and llms.txt.`
  );
}

main();

// Include generated SEO pages and public files in the final deployment check.
checkClientAssets(DIST_DIR);
