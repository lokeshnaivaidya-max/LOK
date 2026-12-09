import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  renderLokEmailTemplate,
  LOK_CID_LOGO,
  type LokEmailTemplateType,
} from '../src/lib/email/templates';
import {
  ACCEPTABLE_USE_DOCUMENT,
  DISCLAIMER_DOCUMENT,
  PRIVACY_DOCUMENT,
  TERMS_DOCUMENT,
} from '../src/lib/legal/legalContent';

test('all 5 LOK custom email templates embed official CID logo without duplicating caption and escape HTML safely', () => {
  const kinds: LokEmailTemplateType[] = [
    'welcome',
    'recovery_otp',
    'security_alert',
    'new_device',
    'account_notice',
  ];

  for (const template of kinds) {
    const rendered = renderLokEmailTemplate({
      template,
      recipientEmail: 'owner@example.com',
      recipientName: '<script>alert(1)</script>',
      otpCode: '482910',
      expiresInMinutes: 10,
      alertAction: 'Signed in from <img src=x onerror=alert(2)>',
      deviceSummary: 'macOS Chrome',
      locationHint: 'Bengaluru, IN',
      noticeHeading: 'Policy update',
      noticeBody: 'Zero-knowledge notice <script>x</script>',
    });

    assert.equal(
      rendered.html.includes(`src="cid:${LOK_CID_LOGO}"`),
      true,
      `Missing CID logo on ${template}`
    );
    assert.equal(
      rendered.html.includes('lokvaultsafe@gmail.com'),
      true,
      `Missing support email on ${template}`
    );
    assert.equal(
      rendered.html.includes('<script>alert(1)</script>'),
      false,
      `Unescaped script tag in ${template}`
    );
    assert.equal(
      rendered.html.includes('<img src=x onerror=alert(2)>'),
      false,
      `Unescaped img tag in ${template}`
    );
    // Strip alt="..." attributes and verify caption is NOT duplicated visually next to the logo image
    const htmlWithoutAlt = rendered.html.replace(/alt="[^"]*"/g, '');
    assert.equal(
      /Lock\. Organize\. Keep\./.test(htmlWithoutAlt),
      false,
      `Duplicated visible caption in HTML for ${template}`
    );
    // Zero decorative emojis or Sparkles glyphs
    assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(rendered.html), false);
  }

  // Logo file exists locally at public/brand/logo.png
  const logoPath = path.resolve(process.cwd(), 'public/brand/logo.png');
  assert.equal(fs.existsSync(logoPath), true);
  assert.ok(fs.statSync(logoPath).size > 1000);
});

test('all static legal documents satisfy required section coverage and honest disclosures', () => {
  assert.equal(TERMS_DOCUMENT.sections.length, 19);
  assert.equal(PRIVACY_DOCUMENT.sections.length >= 15, true);
  assert.equal(DISCLAIMER_DOCUMENT.sections.length, 8);
  assert.equal(ACCEPTABLE_USE_DOCUMENT.sections.length, 9);

  const termsJoined = TERMS_DOCUMENT.sections.map((s) => s.paragraphs.join(' ')).join(' ');
  assert.match(termsJoined, /mandatory consumer protection rights/i);
  assert.match(termsJoined, /Google/i);
  assert.match(termsJoined, /GitHub/i);
  assert.equal(/Continue with Apple/i.test(termsJoined), false);
  assert.equal(/\b(?:OAuth|PKCE|PBKDF2|AES-256-GCM)\b/.test(termsJoined), false);

  const privacyJoined = PRIVACY_DOCUMENT.sections.map((s) => s.paragraphs.join(' ')).join(' ');
  assert.match(privacyJoined, /encrypted/i);
  assert.match(privacyJoined, /passphrase/i);
  assert.equal(/\b(?:AES-256-GCM|PBKDF2|HKDF|AAD)\b/.test(privacyJoined), false);
  assert.match(privacyJoined, /independent third-party security audit/i);
  assert.match(privacyJoined, /GDPR/);
  assert.match(privacyJoined, /CCPA|CPRA/);
  assert.match(privacyJoined, /DPDP|Digital Personal Data Protection/i);
});
