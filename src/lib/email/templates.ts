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

export function extractWelcomeFirstName(recipientName?: string): string | null {
  if (!recipientName) return null;
  const cleaned = recipientName.replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  if (!cleaned) return null;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) return null;
  const firstToken = cleaned.split(/\s+/)[0]?.trim() || '';
  if (!firstToken) return null;
  return firstToken.slice(0, 48);
}

const SITE = 'https://lok-snowy.vercel.app';
const serif = "'Instrument Serif',Georgia,'Times New Roman',serif";
const sans = "Inter,Arial,sans-serif";
const accent = '#39378b';

// Use the same first-party fonts as the site. Clients that strip styles
// retain the inline system font stacks, including for the verification code.
const fonts = [
  ['Instrument Serif', '400', 'normal', 'instrument-serif-latin-400-normal-DnYpCC2O'],
  ['Instrument Serif', '400', 'italic', 'instrument-serif-latin-400-italic-DKMiL14s'],
  ['Inter', '400', 'normal', 'inter-latin-400-normal-C38fXH4l'],
  ['Inter', '600', 'normal', 'inter-latin-600-normal-LgqL8muc'],
].map(([family, weight, style, file]) =>
  `@font-face{font-family:'${family}';font-weight:${weight};font-style:${style};src:url('${SITE}/assets/${file}.woff2') format('woff2')}`
).join('\n');

export function renderLokEmailTemplate(payload: EmailTemplatePayload): RenderedEmailTemplate {
  const name = extractWelcomeFirstName(payload.recipientName);
  const greeting = name ? `Hi ${name},` : 'Hello,';
  const logo = escapeHtml(payload.logoSrc || SITE + '/brand/logo.png');
  const timestamp = payload.timestampIso || new Intl.DateTimeFormat('en-IN', {
    day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric',
    minute: '2-digit', timeZone: 'Asia/Kolkata',
  }).format(new Date()) + ' IST';
  const parts: string[] = [];
  const plain: string[] = [greeting];
  const paragraph = (value: string, small = false) => {
    plain.push(value);
    parts.push(`<p style="margin:0 auto 19px;max-width:420px;font-size:${small ? '14px' : '16px'};line-height:1.65;color:${small ? '#585977' : '#252941'}">${escapeHtml(value).replace(/\n/g, '<br>')}</p>`);
  };
  const button = (label: string, path: string) => {
    plain.push(label + ': ' + SITE + path);
    parts.push(`<a href="${SITE}${path}" style="display:inline-block;background:${accent};color:#fff;border-radius:32px;border:12px solid ${accent};padding:0 24px;font-weight:600;text-decoration:none;line-height:24px">${label}</a>`);
  };
  let heading: string;
  let subject: string;
  switch (payload.template) {
    case 'welcome':
      subject = 'Welcome to LOK — Your digital life, organized.';
      heading = 'Welcome to LOK';
      paragraph('Your vault is ready. Open it to save your first login.');
      paragraph('Keep your recovery key somewhere safe. You’ll need it if you forget your passphrase.');
      button('Open my vault', '/vault');
      break;
    case 'recovery_otp': {
      subject = 'LOK — 6-digit verification code';
      heading = 'Your verification code';
      const code = payload.otpCode || '{{ .Token }}';
      const ttl = payload.expiresInMinutes ?? 5;
      const purpose = payload.otpPurposeLabel;
      paragraph(purpose === 'Authorize vault passphrase recovery (requires your Personal Recovery Key)'
        ? 'Enter this code in LOK to continue recovering your vault passphrase.'
        : purpose ? 'Enter this code in LOK to confirm the request below.\n' + purpose
        : 'Enter this code in LOK to confirm your request.');
      plain.push(code);
      parts.push(`<div style="margin:0 auto 12px"><span style="display:inline-block;border-radius:12px;background:#f1f1ff;padding:12px 16px;color:#33317d;font:600 32px/1.3 ${sans};letter-spacing:5px;font-variant-numeric:tabular-nums">${escapeHtml(code)}</span></div>`);
      paragraph(`Expires in ${ttl} ${ttl === 1 ? 'minute' : 'minutes'}. Single use only.`, true);
      paragraph('Never share this code, even with LOK support. If you didn’t request it, ignore this email.');
      paragraph('Email verification alone cannot decrypt your vault or replace your Personal Recovery Key.', true);
      break;
    }
    case 'new_device':
      subject = 'LOK — New device sign-in notification';
      heading = 'New sign-in to LOK';
      paragraph('We noticed a new sign-in to your LOK account.');
      paragraph([payload.deviceSummary || 'New browser session', timestamp, payload.recipientEmail,
        payload.locationHint, payload.ipMasked].filter(Boolean).join('\n'), true);
      paragraph('If this was you, no action is needed. Otherwise, sign out of other sessions in Settings, secure your Google or GitHub account, and change your vault passphrase.');
      button('Review sessions', '/settings');
      break;
    case 'account_notice':
      heading = payload.noticeHeading || 'Account notice';
      subject = 'LOK — ' + heading.replace(/[\r\n]+/g, ' ');
      paragraph(payload.noticeBody || 'Your LOK account settings have been updated.');
      paragraph(payload.recipientEmail + '\n' + timestamp, true);
      paragraph('Never send passwords, codes, API keys or recovery keys by email.', true);
      button('Contact support', '/contact');
      break;
    default: {
      subject = 'LOK — Security activity alert';
      const event = Object.values(SERVER_SECURITY_EVENT_CATALOG).find(item => item.alertAction === payload.alertAction);
      heading = event?.subjectSuffix || 'Security activity on your account';
      paragraph(payload.alertAction || 'Your vault or security settings have changed.');
      paragraph(payload.recipientEmail + '\n' + timestamp, true);
      paragraph('If you didn’t make this change, revoke other sessions in Settings, secure your Google or GitHub account and contact LOK support right away.');
      button('Contact support', '/contact');
    }
  }
  const link = (path: string, label: string) =>
    `<a href="${SITE}${path}" style="color:${accent};font-weight:600;text-decoration:none">${label}</a>`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(subject)}</title><style>${fonts}
@media only screen and (max-width:500px){.panel{padding:16px!important}.title{font-size:38px!important}.outer{padding:6px!important}}
</style></head>
<body style="margin:0;background:#f1f2fa">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f1f2fa"><tr>
<td class="outer" align="center" style="padding:22px 8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:600px;table-layout:fixed"><tr>
<td class="panel" align="center" style="padding:23px 34px 38px;font:400 16px/1.65 ${sans};text-align:center;color:#252941;overflow-wrap:anywhere;word-break:break-word">
<img width="110" height="110" src="${logo}" alt="LOK" style="display:block;margin:0 auto;border:0">
<h1 class="title" style="font:400 46px/1.1 ${serif};letter-spacing:-1px;color:#171d30;margin:14px 0 8px">${escapeHtml(heading)}</h1>
<div style="margin:0 auto 25px;width:140px;height:9px;font-size:1px;border-top:4px solid #8182ee;border-radius:50%;transform:rotate(-2deg)">&nbsp;</div>
<p style="margin:0 0 19px">${escapeHtml(greeting)}</p>
${parts.join('\n')}
<div style="font:italic 34px/1.25 ${serif};color:#35347b;margin:28px auto 36px">The LOK Team</div>
<div style="font-size:13px">Need help? Visit our ${link('/help','Help Center')}</div>
<div style="width:120px;margin:22px auto;border-top:1px solid #d7d8e7;font-size:0;line-height:0">&nbsp;</div>
<div style="font-size:13px">${link('/security','Security')} &nbsp; · &nbsp; ${link('/privacy','Privacy')} &nbsp; · &nbsp; ${link('/contact','Contact')}</div>
<div style="font-size:12px;letter-spacing:.4px;color:#676980;margin-top:15px">Lock. Organize. Keep.</div>
</td></tr></table></td></tr></table></body></html>`;
  const text = [heading, ...plain, 'The LOK Team', 'Help Center: ' + SITE + '/help',
    'Support: ' + LOK_OFFICIAL_EMAIL, 'Lock. Organize. Keep.'].join('\n\n');
  return { subject, html, text };
}
