import test from 'node:test';
import assert from 'node:assert/strict';
import { BRAND_CATALOG, getBrandById } from '../src/lib/brands/brandCatalog';
import {
  deriveBrandMonogram,
  isAmbiguousQuery,
  resolveItemBrand,
  searchBrands,
} from '../src/lib/brands/brandSearch';
import { vaultItemInputSchema } from '../src/lib/security/validation';

test('brand catalog contains clean non-empty SVGs across Indian and global brands', () => {
  assert.ok(BRAND_CATALOG.length >= 80);
  const seenIds = new Set<string>();

  for (const brand of BRAND_CATALOG) {
    assert.equal(seenIds.has(brand.id), false, `Duplicate brand id: ${brand.id}`);
    seenIds.add(brand.id);
    assert.ok(brand.primaryDomain.includes('.'), `Missing domain for ${brand.id}`);
    if (brand.logo.kind === 'simple-icon') {
      assert.ok(brand.logo.path.length > 10, `Empty SVG path for ${brand.id}`);
    } else {
      assert.ok(brand.logo.layers.length >= 1, `Empty vector layers for ${brand.id}`);
    }
  }
});

test('brand search resolves Indian banks, government portals, global services, domains, and typos cleanly', () => {
  const cases: Array<[string, string]> = [
    ['State Bank of India', 'sbi'],
    ['YONO SBI', 'yono-sbi'],
    ['HDFC Bank', 'hdfc-bank'],
    ['hdfcbank.com', 'hdfc-bank'],
    ['ICICI Bank', 'icici-bank'],
    ['Axis Bank', 'axis-bank'],
    ['Kotak Mahindra Bank', 'kotak'],
    ['Union Bank', 'union-bank'],
    ['bob', 'bank-of-baroda'],
    ['PhonePe', 'phonepe'],
    ['Paytm', 'paytm'],
    ['IRCTC', 'irctc'],
    ['DigiLocker', 'digilocker'],
    ['Jio', 'jio'],
    ['Airtel', 'airtel'],
    ['BSNL', 'bsnl'],
    ['Gmail', 'gmail'],
    ['GitHub', 'github'],
    ['gh', 'github'],
    ['githb', 'github'],
    ['Instagram', 'instagram'],
    ['ig', 'instagram'],
    ['netflx', 'netflix'],
    ['Flipkart', 'flipkart'],
    ['Microsoft', 'microsoft'],
    ['Steam', 'steam'],
    ['Discord', 'discord'],
    ['Supabase', 'supabase'],
    ['Vercel', 'vercel'],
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
});

test('ambiguous queries expose multiple choices instead of guessing silently', () => {
  const sbiResults = searchBrands('sbi', 6);
  assert.equal(isAmbiguousQuery('sbi', sbiResults), true);
  assert.ok(sbiResults.some((r) => r.brand.id === 'sbi'));
  assert.ok(sbiResults.some((r) => r.brand.id === 'yono-sbi'));
  // Ambiguous shorthand must NOT silently pick an icon when brandId isn't saved yet
  assert.equal(resolveItemBrand(undefined, 'sbi', ''), null);
  // Explicit domain or stored brandId resolves unambiguously
  assert.equal(resolveItemBrand(undefined, 'sbi', 'yonosbi.sbi')?.id, 'yono-sbi');
  assert.equal(resolveItemBrand('sbi', 'SBI Personal', '')?.id, 'sbi');

  const googleResults = searchBrands('google', 6);
  assert.equal(isAmbiguousQuery('google', googleResults), true);
  assert.ok(googleResults.some((r) => r.brand.id === 'google'));
  assert.ok(googleResults.some((r) => r.brand.id === 'gmail'));
  assert.ok(googleResults.some((r) => r.brand.id === 'google-pay'));

  const amazonResults = searchBrands('amazon', 6);
  assert.equal(isAmbiguousQuery('amazon', amazonResults), true);
  assert.ok(amazonResults.some((r) => r.brand.id === 'amazon'));
  assert.ok(amazonResults.some((r) => r.brand.id === 'amazon-in'));
  assert.ok(amazonResults.some((r) => r.brand.id === 'aws'));
});

test('deriveBrandMonogram creates clean initials and validation rejects unsafe SVG logo data URLs', () => {
  assert.equal(deriveBrandMonogram('Acme Workspace'), 'AW');
  assert.equal(deriveBrandMonogram('Fastmail'), 'FA');
  assert.ok(getBrandById('sbi')?.logo.kind === 'vector');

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

test('Google, Gmail, Instagram, Microsoft, SBI, and GitHub resolve to recognizable official brand assets', () => {
  const google = getBrandById('google');
  assert.ok(google && google.logo.kind === 'vector');
  assert.equal(google.logo.layers.length, 4);

  const gmail = getBrandById('gmail');
  assert.ok(gmail && gmail.logo.kind === 'vector');
  assert.equal(gmail.logo.layers.length, 5);

  const instagram = getBrandById('instagram');
  assert.ok(instagram && instagram.logo.kind === 'vector');
  assert.ok(instagram.logo.gradients && instagram.logo.gradients.length >= 1);

  const microsoft = getBrandById('microsoft');
  assert.ok(microsoft && microsoft.logo.kind === 'vector');
  assert.equal(microsoft.logo.layers.length, 4);

  const sbi = getBrandById('sbi');
  assert.ok(sbi && sbi.logo.kind === 'vector');
  assert.equal(sbi.brandColor, '#00B5EF');

  const github = getBrandById('github');
  assert.ok(github && github.logo.kind === 'simple-icon');
  assert.ok(github.logo.path.length > 50);
});
