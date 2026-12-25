import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  renderLokEmailTemplate,
  type LokEmailTemplateType,
} from '../src/lib/email/templates';
import {
  ACCEPTABLE_USE_DOCUMENT,
  DISCLAIMER_DOCUMENT,
  PRIVACY_DOCUMENT,
  TERMS_DOCUMENT,
} from '../src/lib/legal/legalContent';

test('all 5 LOK custom email templates use the official HTTPS logo safely and welcome email matches exact copy', () => {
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
      recipientName: '<script>alert(1)</script> Maya',
      otpCode: '482910',
      expiresInMinutes: 10,
      alertAction: 'Signed in from <img src=x onerror=alert(2)>',
      deviceSummary: 'macOS Chrome',
      locationHint: 'Bengaluru, IN',
      noticeHeading: 'Policy update',
      noticeBody: 'Zero-knowledge notice <script>x</script>',
    });

    assert.equal(
      rendered.html.includes('src="https://lok-snowy.vercel.app/brand/logo.png"'),
      true,
      `Missing HTTPS logo on ${template}`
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
    // Header section above main content must NOT duplicate "Lock. Organize. Keep." next to the logo image
    const headerOnly =
      rendered.html.split('LOK OFFICIAL LOGO HEADER')[1]?.split('<h1')[0] ??
      rendered.html.split('<body')[1]?.split('<h1')[0] ??
      '';
    assert.equal(
      /Lock\. Organize\. Keep\./.test(headerOnly.replace(/alt="[^"]*"/g, '')),
      false,
      `Duplicated visible header caption next to logo for ${template}`
    );
    // Zero decorative emojis or Sparkles glyphs
    assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(rendered.html), false);
  }

  // Specific welcome email assertions
  const namedWelcome = renderLokEmailTemplate({
    template: 'welcome',
    recipientEmail: 'aarav@example.com',
    recipientName: 'Aarav Sharma',
  });
  assert.equal(namedWelcome.subject, 'Welcome to LOK — Your digital life, organized.');
  assert.match(namedWelcome.html, /Welcome to LOK, Aarav\./);
  assert.match(namedWelcome.text, /Welcome to LOK, Aarav\./);
  assert.match(namedWelcome.html, /Your vault is ready\. Open it to save your first login\./);
  assert.match(namedWelcome.html, /Open your vault/);
  assert.match(namedWelcome.html, /https:\/\/lok-snowy\.vercel\.app\/vault/);
  assert.match(namedWelcome.html, /https:\/\/lok-snowy\.vercel\.app\/help/);
  assert.match(namedWelcome.html, /https:\/\/lok-snowy\.vercel\.app\/security/);
  assert.match(namedWelcome.html, /https:\/\/lok-snowy\.vercel\.app\/privacy/);
  assert.match(namedWelcome.html, /The LOK Team/);
  assert.match(namedWelcome.html, /Lock\. Organize\. Keep\./);
  assert.match(namedWelcome.html, /Save your Recovery Kit outside your vault/);
  assert.match(namedWelcome.text, /Lock\. Organize\. Keep\./);
  assert.match(namedWelcome.text, /Save your Recovery Kit outside your vault/);

  const unnamedWelcome = renderLokEmailTemplate({
    template: 'welcome',
    recipientEmail: 'someone@example.com',
    recipientName: 'someone@example.com',
  });
  assert.match(unnamedWelcome.html, /Welcome to LOK\./);
  assert.equal(/Welcome to LOK, someone/.test(unnamedWelcome.html), false);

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

test('welcome-name extraction bounds untrusted metadata and recognizes email-shaped names', async () => {
  const { extractWelcomeFirstName } = await import('../src/lib/email/templates');
  assert.equal(extractWelcomeFirstName('  Lokesh Naivaidya  '), 'Lokesh');
  assert.equal(extractWelcomeFirstName('name@example.com'), null);
  assert.equal(extractWelcomeFirstName('name@sub.example.com'), null);
  assert.equal(extractWelcomeFirstName('a'.repeat(100000) + '@example.com'), null);
});
