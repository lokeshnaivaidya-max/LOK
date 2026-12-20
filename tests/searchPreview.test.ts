import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { HEADLINE, INTRO, ANSWERS, STEPS } from '../src/lib/seo/home';
import { generateLlmsTxt, renderPublicRouteBodyHtml, escapeHtml } from '../src/lib/seo/seoGenerators';
import { buildStructuredDataGraph, OG_IMAGE_URL, PUBLIC_INDEXABLE_ROUTES, NON_INDEXABLE_ROUTES, getRouteSeoMetadata } from '../src/lib/seo/seoMetadata';

test('search and answer previews share the landing page copy', () => {
  const html = renderPublicRouteBodyHtml('/');
  const guide = generateLlmsTxt();
  for (const text of [...HEADLINE, INTRO, ...STEPS.flat(), ...ANSWERS.flat()]) {
    assert.ok(html.includes(escapeHtml(text)), text);
  }
  for (const text of [...STEPS.flat(), ...ANSWERS.flat()]) assert.ok(guide.includes(text));
  assert.doesNotMatch(guide, /live device-side protection demonstration/);
});

test('public previews use the current share card and exclude private pages', () => {
  const card = readFileSync(new URL('../public' + new URL(OG_IMAGE_URL).pathname, import.meta.url));
  assert.equal(card.readUInt32BE(16), 1200);
  assert.equal(card.readUInt32BE(20), 630);
  for (const route of PUBLIC_INDEXABLE_ROUTES) {
    assert.ok(JSON.stringify(buildStructuredDataGraph(route)).includes(OG_IMAGE_URL));
    assert.match(getRouteSeoMetadata(route, true).robots, /noindex/);
  }
  for (const route of NON_INDEXABLE_ROUTES) {
    assert.equal(buildStructuredDataGraph(route), null);
    assert.match(getRouteSeoMetadata(route).robots, /noindex/);
  }
});
