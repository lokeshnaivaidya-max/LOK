import test from 'node:test';
import assert from 'node:assert/strict';
import nodemailer from 'nodemailer';
import { dispatchLokEmailViaSmtp } from '../api/_lib/securityServer.js';

test('SMTP pools only within one deployment and fails closed without configured credentials', async () => {
  const original = nodemailer.createTransport;
  const env = process.env;
  let created = 0;
  let sent = 0;
  const payload = { template: 'welcome' as const, recipientEmail: 'synthetic@example.com' };
  try {
    process.env = { ...env, GMAIL_SMTP_USER: 'fixture@example.com', GMAIL_SMTP_APP_PASSWORD: '' };
    nodemailer.createTransport = (() => {
      created++;
      return { sendMail: async () => { sent++; return { messageId: 'synthetic-id' }; } };
    }) as unknown as typeof nodemailer.createTransport;
    await assert.rejects(() => dispatchLokEmailViaSmtp(payload), /SMTP_NOT_CONFIGURED/);
    assert.equal(created, 0);
    process.env.GMAIL_SMTP_APP_PASSWORD = 'synthetic-only-credential';
    assert.equal((await dispatchLokEmailViaSmtp(payload)).messageId, 'synthetic-id');
    assert.equal((await dispatchLokEmailViaSmtp(payload)).messageId, 'synthetic-id');
    assert.equal(created, 1);
    assert.equal(sent, 2);
  } finally {
    nodemailer.createTransport = original;
    process.env = env;
  }
});
