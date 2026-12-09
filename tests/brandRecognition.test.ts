import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BRAND_CATALOG, BRAND_CATEGORIES, getBrandById } from '../src/lib/brands/brandCatalog';
import {
  deriveBrandMonogram,
  isAmbiguousQuery,
  resolveItemBrand,
  searchBrands,
} from '../src/lib/brands/brandSearch';
import { vaultItemInputSchema } from '../src/lib/security/validation';

const PUBLIC_ROOT = path.resolve(process.cwd(), 'public');

test('brand catalog contains >= 500 verified brands with sanitized local assets across all 17 categories', () => {
  assert.ok(BRAND_CATALOG.length >= 500, `Expected >= 500 brands, got ${BRAND_CATALOG.length}`);
  assert.equal(BRAND_CATEGORIES.length, 17);

  const seenIds = new Set<string>();
  const seenAssets = new Set<string>();

  for (const cat of BRAND_CATEGORIES) {
    assert.ok(
      BRAND_CATALOG.some((b) => b.category === cat),
      `Expected at least one brand in category "${cat}"`
    );
  }

  for (const brand of BRAND_CATALOG) {
    assert.equal(seenIds.has(brand.id), false, `Duplicate brand id: ${brand.id}`);
    seenIds.add(brand.id);
    assert.ok(brand.primaryDomain.includes('.'), `Missing primaryDomain for ${brand.id}`);
    assert.ok(brand.assetPath.startsWith(`/brands/${brand.assetCategory}/`), `Bad assetPath for ${brand.id}`);
    assert.equal(seenAssets.has(brand.assetPath), false, `Duplicate assetPath: ${brand.assetPath}`);
    seenAssets.add(brand.assetPath);

    const diskPath = path.join(PUBLIC_ROOT, brand.assetPath.replace(/^\/+/, ''));
    assert.equal(fs.existsSync(diskPath), true, `Missing asset file on disk: ${diskPath}`);

    const buf = fs.readFileSync(diskPath);
    if (brand.assetFormat === 'svg') {
      const svg = buf.toString('utf8');
      assert.match(svg, /<svg\b[^>]*>/i, `Invalid SVG root for ${brand.id}`);
      assert.match(svg, /viewBox=/i, `Missing viewBox for ${brand.id}`);
      assert.equal(
        /<script|foreignObject|\bon[a-z]+\s*=|javascript:|(?:href|xlink:href|src)\s*=\s*["']https?:\/\/|url\(\s*['"]?https?:\/\//i.test(svg),
        false,
        `Unsafe SVG markup in ${brand.id}`
      );
    } else if (brand.assetFormat === 'png') {
      assert.ok(buf.length > 24, `Corrupt PNG length for ${brand.id}`);
      assert.equal(buf[0], 0x89, `Bad PNG header for ${brand.id}`);
      assert.equal(buf[1], 0x50, `Bad PNG header for ${brand.id}`);
      const w = buf.readUInt32BE(16);
      const h = buf.readUInt32BE(20);
      assert.ok(w >= 24 && h >= 24, `PNG too small (${w}x${h}) for ${brand.id}`);
    }
  }

  // Ensure legacy manual SVG approximation module stays deleted
  assert.equal(fs.existsSync(path.resolve(process.cwd(), 'src/lib/brands/indianBrands.ts')), false);
});

test('all 47 required AI platforms have distinct, accurate brand entries', () => {
  const requiredAiIds = [
    'openai', 'chatgpt', 'google-gemini', 'google-ai-studio', 'google-notebooklm', 'google-labs',
    'anthropic', 'claude', 'microsoft-copilot', 'github-copilot', 'perplexity', 'grok', 'xai',
    'deepseek', 'mistral', 'le-chat', 'huggingface', 'meta-ai', 'poe', 'character-ai',
    'midjourney', 'leonardo-ai', 'ideogram', 'elevenlabs', 'suno', 'udio', 'runway', 'kling-ai',
    'replit', 'cursor', 'windsurf', 'lovable', 'bolt-new', 'v0', 'openrouter', 'groq',
    'together-ai', 'fireworks-ai', 'replicate', 'ollama', 'lm-studio', 'wispr-flow', 'gamma',
    'genspark', 'manus', 'qwen', 'kimi',
  ];

  for (const id of requiredAiIds) {
    const brand = getBrandById(id);
    assert.ok(brand, `Missing required AI platform: ${id}`);
    assert.equal(brand.assetCategory, 'ai', `Expected AI asset folder for ${id}`);
  }

  assert.notEqual(getBrandById('openai')?.assetPath, getBrandById('chatgpt')?.assetPath);
  assert.notEqual(getBrandById('anthropic')?.assetPath, getBrandById('claude')?.assetPath);
  assert.notEqual(getBrandById('google-gemini')?.assetPath, getBrandById('google')?.assetPath);
});

test('all required Indian banks, fintechs, gov portals, commerce, travel, and telecom services are registered', () => {
  const requiredIndiaIds = [
    'sbi', 'yono-sbi', 'hdfc-bank', 'icici-bank', 'axis-bank', 'kotak', 'bank-of-baroda',
    'pnb', 'canara-bank', 'union-bank', 'indian-bank', 'indian-overseas-bank',
    'central-bank-of-india', 'bank-of-india', 'idfc-first-bank', 'federal-bank',
    'south-indian-bank', 'karnataka-bank', 'rbl-bank', 'yes-bank', 'indusind-bank',
    'au-small-finance-bank', 'phonepe', 'google-pay', 'paytm', 'bhim', 'amazon-pay', 'cred',
    'slice', 'jupiter', 'fi-money', 'navi', 'groww', 'zerodha', 'upstox', 'angel-one',
    'dhan', 'indmoney', 'coindcx', 'digilocker', 'umang', 'uidai', 'protean-pan', 'nsdl', 'utiitsl-pan', 'incometax',
    'epfo', 'irctc', 'passport-seva', 'national-scholarship-portal', 'swayam', 'nptel',
    'ap-meeseva', 'telangana-meeseva', 'flipkart', 'myntra', 'ajio', 'meesho', 'nykaa',
    'amazon-in', 'bigbasket', 'blinkit', 'zepto', 'swiggy', 'zomato', 'swiggy-instamart',
    'makemytrip', 'goibibo', 'ixigo', 'redbus', 'rapido', 'ola', 'uber', 'indigo', 'air-india',
    'jio', 'myjio', 'airtel', 'airtel-thanks', 'vi', 'bsnl', 'act-fibernet', 'hotstar',
    'sonyliv', 'zee5', 'sun-nxt', 'aha', 'netflix', 'prime-video', 'spotify',
  ];

  for (const id of requiredIndiaIds) {
    assert.ok(getBrandById(id), `Missing Indian / key service brand: ${id}`);
  }
});

test('PAN Card resolves to neutral fallback while Protean, NSDL, UTIITSL, and Income Tax Department remain distinct', () => {
  assert.equal(resolveItemBrand(undefined, 'PAN Card', ''), null);
  assert.equal(resolveItemBrand('pan-card', 'PAN Card', ''), null);
  assert.equal(resolveItemBrand('pan-services', 'PAN Card', ''), null);
  assert.equal(resolveItemBrand(undefined, 'Permanent Account Number', ''), null);

  assert.equal(resolveItemBrand(undefined, '', 'https://tinpan.proteantech.in/')?.id, 'protean-pan');
  assert.equal(resolveItemBrand(undefined, '', 'https://nsdl.co.in/')?.id, 'nsdl');
  assert.equal(resolveItemBrand(undefined, '', 'https://www.pan.utiitsl.com/')?.id, 'utiitsl-pan');
  assert.equal(resolveItemBrand(undefined, '', 'https://eportal.incometax.gov.in/')?.id, 'incometax');

  // Distinct product logos rather than parent mark reuse
  assert.notEqual(getBrandById('adobe')?.assetPath, getBrandById('adobe-creative-cloud')?.assetPath);
  assert.notEqual(getBrandById('zoho')?.assetPath, getBrandById('zoho-mail')?.assetPath);
  assert.notEqual(getBrandById('spotify')?.assetPath, getBrandById('spotify-podcasts')?.assetPath);
  assert.notEqual(getBrandById('swayam')?.assetPath, getBrandById('nptel')?.assetPath);
  assert.equal(getBrandById('name-com')?.primaryDomain, 'name.com');
  assert.equal(resolveItemBrand(undefined, '', 'https://domains.cloudflare.com/')?.id, 'cloudflare-registrar');
});

test('subdomain resolution ranks exact product hosts ahead of parent company domains', () => {
  const urlCases: Array<[string, string]> = [
    ['https://gemini.google.com/app', 'google-gemini'],
    ['https://mail.google.com/mail/u/0/', 'gmail'],
    ['https://drive.google.com/', 'google-drive'],
    ['https://cloud.google.com/', 'google-cloud'],
    ['https://photos.google.com/', 'google-photos'],
    ['https://aistudio.google.com/', 'google-ai-studio'],
    ['https://notebooklm.google.com/', 'google-notebooklm'],
    ['https://accounts.google.com/', 'google'],
    ['https://chatgpt.com/', 'chatgpt'],
    ['https://platform.openai.com/api-keys', 'openai'],
    ['https://claude.ai/', 'claude'],
    ['https://console.anthropic.com/', 'anthropic'],
    ['https://copilot.microsoft.com/', 'microsoft-copilot'],
    ['https://portal.azure.com/', 'azure'],
    ['https://outlook.live.com/', 'outlook'],
    ['https://onedrive.live.com/', 'onedrive'],
    ['https://github.com/features/copilot', 'github-copilot'],
    ['https://github.com/settings/tokens', 'github'],
    ['https://yonosbi.sbi/', 'yono-sbi'],
    ['https://onlinesbi.sbi/', 'sbi'],
    ['https://mail.zoho.com/', 'zoho-mail'],
    ['https://accounts.zoho.com/', 'zoho'],
    ['https://aws.amazon.com/', 'aws'],
    ['https://www.amazon.in/', 'amazon-in'],
    ['https://www.amazon.com/', 'amazon'],
  ];

  for (const [url, expectedId] of urlCases) {
    const resolved = resolveItemBrand(undefined, '', url);
    assert.equal(resolved?.id, expectedId, `Expected URL "${url}" -> "${expectedId}", got "${resolved?.id}"`);
  }
});

test('search handles abbreviations, historical names, typos, and legacy brand IDs', () => {
  const cases: Array<[string, string]> = [
    ['State Bank of India', 'sbi'],
    ['YONO SBI', 'yono-sbi'],
    ['HDFC Bank', 'hdfc-bank'],
    ['hdfcbank.com', 'hdfc-bank'],
    ['bob', 'bank-of-baroda'],
    ['pnb', 'pnb'],
    ['bofa', 'bank-of-america'],
    ['gh', 'github'],
    ['githb', 'github'],
    ['ig', 'instagram'],
    ['netflx', 'netflix'],
    ['Bard', 'google-gemini'],
    ['Twitter', 'x-twitter'],
    ['TransferWise', 'wise'],
    ['Hotstar', 'hotstar'],
    ['Vistara', 'air-india'],
    ['gemini.google.com', 'google-gemini'],
    ['mail.google.com', 'gmail'],
    ['chatgpt.com', 'chatgpt'],
    ['claude.ai', 'claude'],
  ];

  for (const [query, expectedId] of cases) {
    const results = searchBrands(query, 6);
    assert.ok(results.length > 0, `No brand search results for "${query}"`);
    assert.equal(
      results[0].brand.id,
      expectedId,
      `Expected top match for "${query}" to be "${expectedId}", got "${results[0].brand.id}"`
    );
  }

  // Legacy ID compatibility
  assert.equal(getBrandById('apollo247')?.id, 'apollo247');
  assert.equal(getBrandById('twitter')?.id, 'x-twitter');
  assert.equal(getBrandById('transferwise')?.id, 'wise');
  assert.equal(getBrandById('100-percent-govt-us')?.id, 'login-gov');
});

test('ambiguous queries expose multiple choices instead of guessing silently', () => {
  const sbiResults = searchBrands('sbi', 6);
  assert.equal(isAmbiguousQuery('sbi', sbiResults), true);
  assert.ok(sbiResults.some((r) => r.brand.id === 'sbi'));
  assert.ok(sbiResults.some((r) => r.brand.id === 'yono-sbi'));
  assert.equal(resolveItemBrand(undefined, 'sbi', ''), null);
  assert.equal(resolveItemBrand(undefined, 'sbi', 'yonosbi.sbi')?.id, 'yono-sbi');
  assert.equal(resolveItemBrand('sbi', 'SBI Personal', '')?.id, 'sbi');

  const googleResults = searchBrands('google', 8);
  assert.equal(isAmbiguousQuery('google', googleResults), true);
  assert.ok(googleResults.some((r) => r.brand.id === 'google'));
  assert.ok(googleResults.some((r) => r.brand.id === 'gmail'));
  assert.ok(googleResults.some((r) => r.brand.id === 'google-gemini'));

  const amazonResults = searchBrands('amazon', 8);
  assert.equal(isAmbiguousQuery('amazon', amazonResults), true);
  assert.ok(amazonResults.some((r) => r.brand.id === 'amazon'));
  assert.ok(amazonResults.some((r) => r.brand.id === 'amazon-in'));
  assert.ok(amazonResults.some((r) => r.brand.id === 'aws'));
});

test('deriveBrandMonogram creates clean initials and validation rejects unsafe SVG logo data URLs', () => {
  assert.equal(deriveBrandMonogram('Acme Workspace'), 'AW');
  assert.equal(deriveBrandMonogram('Fastmail'), 'FA');

  const unsafeSvg = vaultItemInputSchema.safeParse({
    title: 'Local Portal',
    type: 'login',
    category: 'personal',
    collectionId: null,
    customLogoDataUrl: 'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9ImFsZXJ0KDEpIj48L3N2Zz4=',
  });
  assert.equal(unsafeSvg.success, false);

  const safePng = vaultItemInputSchema.safeParse({
    title: 'Local Portal',
    type: 'login',
    category: 'personal',
    collectionId: null,
    brandId: 'sbi',
    customLogoDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  });
  assert.equal(safePng.success, true);
});
