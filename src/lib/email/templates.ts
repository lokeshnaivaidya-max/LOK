export type LokEmailTemplateType =
  | 'welcome'
  | 'recovery_otp'
  | 'security_alert'
  | 'new_device'
  | 'account_notice';

export type ServerSecurityEmailEventKey =
  | 'passphrase_changed'
  | 'passphrase_recovered'
  | 'recovery_key_created'
  | 'recovery_key_rotated'
  | 'recovery_key_revoked'
  | 'mfa_enabled'
  | 'mfa_disabled'
  | 'sessions_revoked'
  | 'vault_reset'
  | 'account_deleted';

export const LOK_OFFICIAL_EMAIL = 'lokvaultsafe@gmail.com';
export const LOK_CID_LOGO = 'lok-official-logo@lok';

export interface ServerGeneratedEventSpec {
  template: 'security_alert' | 'account_notice';
  subjectSuffix: string;
  alertAction: string;
  noticeHeading?: string;
  noticeBody?: string;
}

export const SERVER_SECURITY_EVENT_CATALOG: Record<
  ServerSecurityEmailEventKey,
  ServerGeneratedEventSpec
> = {
  passphrase_changed: {
    template: 'security_alert',
    subjectSuffix: 'Vault passphrase changed',
    alertAction: 'Your LOK vault passphrase was rotated and re-wrapped locally.',
  },
  passphrase_recovered: {
    template: 'security_alert',
    subjectSuffix: 'Vault passphrase recovered',
    alertAction:
      'Your LOK vault passphrase was recovered using your Personal Recovery Key and verified email/MFA session. Other sessions were revoked.',
  },
  recovery_key_created: {
    template: 'security_alert',
    subjectSuffix: 'Personal Recovery Key created',
    alertAction: 'A new Personal Recovery Key was created for your encrypted LOK vault.',
  },
  recovery_key_rotated: {
    template: 'security_alert',
    subjectSuffix: 'Personal Recovery Key regenerated',
    alertAction:
      'Your Personal Recovery Key was rotated. Earlier recovery keys no longer unwrap your vault.',
  },
  recovery_key_revoked: {
    template: 'security_alert',
    subjectSuffix: 'Personal Recovery Key revoked',
    alertAction:
      'Your Personal Recovery Key wrap material was removed from your vault configuration.',
  },
  mfa_enabled: {
    template: 'security_alert',
    subjectSuffix: 'Two-factor authentication enabled',
    alertAction: 'A TOTP authenticator factor was verified and enabled on your LOK account.',
  },
  mfa_disabled: {
    template: 'security_alert',
    subjectSuffix: 'Two-factor authentication updated',
    alertAction: 'A TOTP two-factor authentication factor was removed from your LOK account.',
  },
  sessions_revoked: {
    template: 'security_alert',
    subjectSuffix: 'Other active sessions signed out',
    alertAction: 'All other LOK sessions were signed out from your account settings.',
  },
  vault_reset: {
    template: 'account_notice',
    subjectSuffix: 'Encrypted vault reset completed',
    alertAction: 'Encrypted vault reset completed.',
    noticeHeading: 'Your encrypted LOK vault was reset.',
    noticeBody:
      'All previously encrypted vault records, custom collections, and key wrapping material for your account were erased after explicit confirmation. Your OAuth account remains active for creating a fresh vault.',
  },
  account_deleted: {
    template: 'account_notice',
    subjectSuffix: 'Account permanently deleted',
    alertAction: 'LOK account permanently deleted.',
    noticeHeading: 'Your LOK account has been deleted.',
    noticeBody:
      'Your LOK account, encrypted vault items, custom collections, preferences, sessions, and key configuration have been permanently purged from application tables following your verified deletion request.',
  },
};

export interface EmailTemplatePayload {
  template: LokEmailTemplateType;
  recipientEmail: string;
  recipientName?: string;
  otpCode?: string;
  otpPurposeLabel?: string;
  expiresInMinutes?: number;
  deviceSummary?: string;
  locationHint?: string;
  ipMasked?: string;
  timestampIso?: string;
  alertAction?: string;
  noticeHeading?: string;
  noticeBody?: string;
  logoSrc?: string;
}

export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildEmailShell(opts: {
  kicker: string;
  heading: string;
  intro: string;
  bodyRows: string;
  warningTitle: string;
  warningBody: string;
  logoSrc: string;
}): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>LOK — ${escapeHtml(opts.kicker)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F6F7FA;color:#171D30;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F6F7FA;">
      <tr>
        <td align="center" style="padding:36px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#FFFFFF;border-top:2px solid #18213B;border-bottom:1px solid #E4E7F0;padding:0 28px;">
            <tr>
              <td style="padding:28px 0 22px 0;border-bottom:1px solid #E4E7F0;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td align="left" style="vertical-align:middle;">
                      <img
                        src="${escapeHtml(opts.logoSrc)}"
                        alt="LOK — Lock. Organize. Keep."
                        width="84"
                        height="84"
                        style="display:block;border:0;height:auto;max-width:84px;"
                      />
                    </td>
                    <td align="right" style="vertical-align:bottom;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#304DA8;font-weight:700;">
                      ${escapeHtml(opts.kicker)}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <tr>
              <td style="padding:26px 0 18px 0;">
                <h1 style="margin:0 0 12px 0;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:28px;line-height:1.15;letter-spacing:-0.02em;font-weight:700;color:#171D30;">
                  ${escapeHtml(opts.heading)}
                </h1>
                <p style="margin:0;font-size:14px;line-height:1.65;color:#5E657A;">
                  ${opts.intro}
                </p>
              </td>
            </tr>

            ${opts.bodyRows}

            <tr>
              <td style="padding:8px 0 26px 0;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FCE0CC;border-radius:6px;">
                  <tr>
                    <td style="padding:16px 18px;">
                      <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#171D30;">
                        ${escapeHtml(opts.warningTitle)}
                      </p>
                      <p style="margin:0;font-size:12px;line-height:1.6;color:#171D30;">
                        ${opts.warningBody}
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <tr>
              <td style="padding:18px 0 26px 0;border-top:1px solid #E4E7F0;font-size:12px;line-height:1.65;color:#5E657A;">
                <p style="margin:0 0 4px 0;">
                  Official LOK support &amp; notices:
                  <a href="mailto:${LOK_OFFICIAL_EMAIL}" style="color:#304DA8;text-decoration:none;font-family:'Courier New',Courier,monospace;">${LOK_OFFICIAL_EMAIL}</a>
                </p>
                <p style="margin:0;">
                  <a href="https://lok-snowy.vercel.app" style="color:#171D30;text-decoration:none;">lok-snowy.vercel.app</a>
                  &nbsp;&middot;&nbsp; Google &amp; GitHub OAuth only
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function renderLokEmailTemplate(payload: EmailTemplatePayload): RenderedEmailTemplate {
  const logoSrc = payload.logoSrc || `cid:${LOK_CID_LOGO}`;
  const greetingName = payload.recipientName?.trim()
    ? escapeHtml(payload.recipientName.trim())
    : 'there';
  const emailEscaped = escapeHtml(payload.recipientEmail);
  const timestamp = escapeHtml(
    payload.timestampIso || new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
  );

  if (payload.template === 'welcome') {
    const subject = 'Welcome to LOK — Your personal encrypted vault';
    const html = buildEmailShell({
      kicker: 'WELCOME',
      heading: `Welcome to LOK, ${greetingName}.`,
      intro:
        'Your account is connected through OAuth and ready for a client-side vault passphrase. Everything you store is sealed with AES-256-GCM inside your browser before ciphertext reaches Supabase.',
      logoSrc,
      bodyRows: `
        <tr>
          <td style="padding:12px 0 20px 0;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #E4E7F0;border-bottom:1px solid #E4E7F0;">
              <tr>
                <td style="padding:12px 0;font-size:12px;color:#5E657A;">Account</td>
                <td align="right" style="padding:12px 0;font-size:12px;font-family:'Courier New',Courier,monospace;color:#171D30;">${emailEscaped}</td>
              </tr>
              <tr>
                <td style="padding:12px 0;border-top:1px solid #E4E7F0;font-size:12px;color:#5E657A;">Sign-in method</td>
                <td align="right" style="padding:12px 0;border-top:1px solid #E4E7F0;font-size:12px;color:#304DA8;font-weight:600;">Google or GitHub OAuth</td>
              </tr>
              <tr>
                <td style="padding:12px 0;border-top:1px solid #E4E7F0;font-size:12px;color:#5E657A;">Vault access</td>
                <td align="right" style="padding:12px 0;border-top:1px solid #E4E7F0;font-size:12px;">
                  <a href="https://lok-snowy.vercel.app/vault" style="color:#18213B;font-weight:700;text-decoration:underline;">Open your vault</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>`,
      warningTitle: 'Protect your vault passphrase & Recovery Kit',
      warningBody:
        'LOK never receives or stores your vault passphrase or Personal Recovery Key. Save your Personal Recovery Kit offline and export encrypted backups (.lok-backup.json) inside Settings.',
    });

    const text = [
      `Welcome to LOK, ${payload.recipientName?.trim() || 'there'}.`,
      `Account: ${payload.recipientEmail}`,
      'Sign in continues strictly through Google or GitHub OAuth.',
      'Protect your separate vault passphrase, store your Personal Recovery Kit offline, and maintain encrypted backups.',
      `Support: ${LOK_OFFICIAL_EMAIL}`,
    ].join('\n\n');

    return { subject, html, text };
  }

  if (payload.template === 'recovery_otp') {
    const code = escapeHtml(payload.otpCode || '{{ .Token }}');
    const ttl = payload.expiresInMinutes ?? 5;
    const purposeText = escapeHtml(
      payload.otpPurposeLabel || 'Confirm your sensitive account action.'
    );
    const subject = 'LOK — 6-digit verification code';
    const html = buildEmailShell({
      kicker: 'VERIFICATION CODE',
      heading: 'Confirm your account action.',
      intro: `${purposeText} Enter this single-use verification code to authorize the request. Email verification alone never decrypts your vault or recovers a forgotten passphrase.`,
      logoSrc,
      bodyRows: `
        <tr>
          <td style="padding:14px 0 22px 0;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#DEE3FF;border-radius:6px;">
              <tr>
                <td align="center" style="padding:22px 16px;">
                  <span style="display:block;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#304DA8;font-weight:700;margin-bottom:8px;">
                    One-time verification code
                  </span>
                  <span style="font-family:'Courier New',Courier,monospace;font-size:32px;font-weight:700;letter-spacing:0.22em;color:#18213B;">
                    ${code}
                  </span>
                  <span style="display:block;font-size:12px;color:#5E657A;margin-top:10px;">
                    Expires in ${ttl} minutes · Single use only
                  </span>
                </td>
              </tr>
            </table>
          </td>
        </tr>`,
      warningTitle: 'Security notice',
      warningBody:
        'Never share this code with anyone. LOK support never asks for passwords, API keys, OTPs, personal recovery keys, or your vault passphrase. Email verification never decrypts your vault.',
    });

    const text = [
      'Your LOK verification code:',
      `${payload.otpCode || '{{ .Token }}'}`,
      `Purpose: ${payload.otpPurposeLabel || 'Confirm sensitive account action'}`,
      `Expires in ${ttl} minutes. Single use only.`,
      'Email verification never decrypts your vault or bypasses your vault passphrase / Personal Recovery Key.',
      `Support: ${LOK_OFFICIAL_EMAIL}`,
    ].join('\n\n');

    return { subject, html, text };
  }

  if (payload.template === 'new_device') {
    const device = escapeHtml(payload.deviceSummary || 'Unrecognized browser session');
    const location = escapeHtml(payload.locationHint || 'Location unavailable');
    const ip = escapeHtml(payload.ipMasked || 'Masked');
    const subject = 'LOK — New device sign-in notification';
    const html = buildEmailShell({
      kicker: 'NEW DEVICE SIGN-IN',
      heading: 'A new session opened your account.',
      intro:
        'Your OAuth account signed into LOK from a newly observed browser context. Stored credentials still require your separate local vault passphrase before decryption.',
      logoSrc,
      bodyRows: `
        <tr>
          <td style="padding:12px 0 20px 0;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #E4E7F0;border-bottom:1px solid #E4E7F0;">
              <tr>
                <td style="padding:11px 0;font-size:12px;color:#5E657A;">Account</td>
                <td align="right" style="padding:11px 0;font-size:12px;font-family:'Courier New',Courier,monospace;color:#171D30;">${emailEscaped}</td>
              </tr>
              <tr>
                <td style="padding:11px 0;border-top:1px solid #E4E7F0;font-size:12px;color:#5E657A;">Device / browser</td>
                <td align="right" style="padding:11px 0;border-top:1px solid #E4E7F0;font-size:12px;color:#171D30;">${device}</td>
              </tr>
              <tr>
                <td style="padding:11px 0;border-top:1px solid #E4E7F0;font-size:12px;color:#5E657A;">Approximate context</td>
                <td align="right" style="padding:11px 0;border-top:1px solid #E4E7F0;font-size:12px;color:#171D30;">${location} (${ip})</td>
              </tr>
              <tr>
                <td style="padding:11px 0;border-top:1px solid #E4E7F0;font-size:12px;color:#5E657A;">Observed at</td>
                <td align="right" style="padding:11px 0;border-top:1px solid #E4E7F0;font-size:12px;font-family:'Courier New',Courier,monospace;color:#171D30;">${timestamp}</td>
              </tr>
            </table>
          </td>
        </tr>`,
      warningTitle: 'Not you?',
      warningBody: `Sign out other sessions in Settings, revoke connected sessions in your Google or GitHub security console, rotate your vault passphrase, and contact ${LOK_OFFICIAL_EMAIL}. Never include passwords or passphrases in replies.`,
    });

    const text = [
      'New device sign-in to LOK.',
      `Account: ${payload.recipientEmail}`,
      `Device: ${payload.deviceSummary || 'Unrecognized browser session'}`,
      `Observed at: ${payload.timestampIso || timestamp}`,
      `If this was not you, sign out other sessions in Settings and contact ${LOK_OFFICIAL_EMAIL}.`,
    ].join('\n\n');

    return { subject, html, text };
  }

  if (payload.template === 'account_notice') {
    const title = payload.noticeHeading || 'Important update regarding your LOK account.';
    const body =
      payload.noticeBody ||
      'We are writing to notify you of an administrative or configuration update related to your LOK account.';
    const subject = `LOK — ${payload.noticeHeading || 'Account notice'}`;
    const html = buildEmailShell({
      kicker: 'ACCOUNT NOTICE',
      heading: title,
      intro: escapeHtml(body),
      logoSrc,
      bodyRows: `
        <tr>
          <td style="padding:12px 0 20px 0;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #E4E7F0;border-bottom:1px solid #E4E7F0;">
              <tr>
                <td style="padding:11px 0;font-size:12px;color:#5E657A;">Account</td>
                <td align="right" style="padding:11px 0;font-size:12px;font-family:'Courier New',Courier,monospace;color:#171D30;">${emailEscaped}</td>
              </tr>
              <tr>
                <td style="padding:11px 0;border-top:1px solid #E4E7F0;font-size:12px;color:#5E657A;">Timestamp</td>
                <td align="right" style="padding:11px 0;border-top:1px solid #E4E7F0;font-size:12px;font-family:'Courier New',Courier,monospace;color:#171D30;">${timestamp}</td>
              </tr>
            </table>
          </td>
        </tr>`,
      warningTitle: 'Confidentiality reminder',
      warningBody: `Official messages originate strictly from ${LOK_OFFICIAL_EMAIL}. Never send credentials, API keys, OTPs, Personal Recovery Keys, or your vault passphrase by email.`,
    });

    const text = [
      title,
      body,
      `Account: ${payload.recipientEmail}`,
      `Official address: ${LOK_OFFICIAL_EMAIL}`,
    ].join('\n\n');

    return { subject, html, text };
  }

  // Default: security_alert
  const actionLabel = escapeHtml(
    payload.alertAction || 'Vault configuration or security settings updated'
  );
  const subject = 'LOK — Security activity alert';
  const html = buildEmailShell({
    kicker: 'SECURITY ALERT',
    heading: 'Security activity on your account.',
    intro:
      'A security-relevant event was recorded for your LOK account at <span style="font-family:\'Courier New\',Courier,monospace;color:#171D30;">https://lok-snowy.vercel.app</span>. Zero-knowledge vault payloads remain encrypted end to end.',
    logoSrc,
    bodyRows: `
      <tr>
        <td style="padding:12px 0 20px 0;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #E4E7F0;border-bottom:1px solid #E4E7F0;">
            <tr>
              <td style="padding:11px 0;font-size:12px;color:#5E657A;">Account</td>
              <td align="right" style="padding:11px 0;font-size:12px;font-family:'Courier New',Courier,monospace;color:#171D30;">${emailEscaped}</td>
            </tr>
            <tr>
              <td style="padding:11px 0;border-top:1px solid #E4E7F0;font-size:12px;color:#5E657A;">Recorded event</td>
              <td align="right" style="padding:11px 0;border-top:1px solid #E4E7F0;font-size:12px;font-weight:600;color:#171D30;">${actionLabel}</td>
            </tr>
            <tr>
              <td style="padding:11px 0;border-top:1px solid #E4E7F0;font-size:12px;color:#5E657A;">Observed at</td>
              <td align="right" style="padding:11px 0;border-top:1px solid #E4E7F0;font-size:12px;font-family:'Courier New',Courier,monospace;color:#171D30;">${timestamp}</td>
            </tr>
          </table>
        </td>
      </tr>`,
    warningTitle: 'Important reminder',
    warningBody: `If you did not authorize this event, revoke other active sessions in Settings, revoke Google or GitHub OAuth tokens immediately, and contact ${LOK_OFFICIAL_EMAIL}. Never reply with passwords, API keys, OTPs, Personal Recovery Keys, or your vault passphrase.`,
  });

  const text = [
    'LOK Security Alert',
    `Account: ${payload.recipientEmail}`,
    `Event: ${payload.alertAction || 'Vault configuration or security settings updated'}`,
    `Observed at: ${timestamp}`,
    `If unrecognized, revoke sessions immediately and contact ${LOK_OFFICIAL_EMAIL}.`,
  ].join('\n\n');

  return { subject, html, text };
}
