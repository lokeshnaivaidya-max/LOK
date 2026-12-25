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
  if (!recipientName || recipientName.length > 512) return null;
  const cleaned = recipientName.replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  if (!cleaned) return null;
  // Bounded, linear mailbox-shaped-name detection. Avoid overlapping,
  // backtracking repetitions on user-controlled identity metadata.
  const at = cleaned.indexOf('@');
  const dot = cleaned.lastIndexOf('.');
  if (at > 0 && at === cleaned.lastIndexOf('@') && dot > at + 1 &&
      dot < cleaned.length - 1 && !/\s/.test(cleaned)) return null;
  const firstToken = cleaned.split(/\s+/)[0]?.trim() || '';
  if (!firstToken) return null;
  return firstToken.slice(0, 48);
}

const SITE = 'https://lok-snowy.vercel.app';
const serif = "'Instrument Serif',Georgia,'Times New Roman',serif";
const sans = "Inter,Arial,sans-serif";
const accent = '#090909';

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
    parts.push(`<p style="margin:0 0 19px;font-size:${small ? '14px' : '16px'};line-height:1.65;color:${small ? '#585858' : '#202020'}">${escapeHtml(value).replace(/\n/g, '<br>')}</p>`);
  };
  const button = (label: string, path: string) => {
    plain.push(label + ': ' + SITE + path);
    parts.push(`<a href="${SITE}${path}" style="display:inline-block;background:${accent};color:#fff;border-radius:32px;border:12px solid ${accent};padding:0 17px;font-weight:600;text-decoration:none;line-height:24px">${label}</a>`);
  };
  let heading: string;
  let subject: string;
  switch (payload.template) {
    case 'welcome':
      subject = 'Welcome to LOK — Your digital life, organized.';
      heading = name ? 'Welcome to LOK, ' + name + '.' : 'Welcome to LOK.';
      paragraph('Your vault is ready. Open it to save your first login.');
      paragraph('Save your Recovery Kit outside your vault. You can upload the file if you ever forget your passphrase. No need to memorize the recovery key.');
      button('Open your vault', '/vault');
      break;
    case 'recovery_otp': {
      subject = 'LOK — 6-digit verification code';
      heading = 'Your verification code.';
      const code = payload.otpCode || '{{ .Token }}';
      const ttl = payload.expiresInMinutes ?? 5;
      const purpose = payload.otpPurposeLabel;
      paragraph(purpose === 'Authorize vault passphrase recovery (requires your Personal Recovery Key)'
        ? 'Enter this code in LOK to continue recovering your vault passphrase.'
        : purpose ? 'Enter this code in LOK to confirm the request below.\n' + purpose
        : 'Enter this code in LOK to confirm your request.');
      plain.push(code);
      parts.push(`<div style="margin:4px 0 17px"><span style="display:block;text-align:center;border:1px solid #d8d8d8;border-radius:12px;background:#f5f5f5;padding:20px 12px;color:#090909;font:600 34px/1.3 monospace;letter-spacing:8px;font-variant-numeric:tabular-nums">${escapeHtml(code)}</span></div>`);
      paragraph(`Expires in ${ttl} ${ttl === 1 ? 'minute' : 'minutes'}. Single use only.`, true);
      paragraph('Never share this code, even with LOK support. If you didn’t request it, ignore this email.');
      paragraph('Email verification alone cannot decrypt your vault or replace your Personal Recovery Key.', true);
      break;
    }
    case 'new_device':
      subject = 'LOK — New device sign-in notification';
      heading = 'New browser sign-in.';
      paragraph('We noticed a sign-in from a browser profile we haven\'t notified you about before.');
      const details = [payload.deviceSummary || 'New browser session', timestamp, payload.recipientEmail].join('\n');
      plain.push(details);
      parts.push(`<div style="background:#f5f5f5;border:1px solid #dedede;border-radius:12px;padding:16px 18px;margin:0 0 20px;font-size:14px;line-height:1.7;color:#202020">${escapeHtml(details).replace(/\n/g, '<br>')}</div>`);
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
<title>${escapeHtml(subject)}</title><style>
@media only screen and (max-width:500px){.panel{padding:24px!important}.title{font-size:32px!important}.outer{padding:8px!important}}
</style></head>
<body style="margin:0;background:#f1f1f1">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f1f1f1"><tr>
<td class="outer" align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:560px;table-layout:fixed;border:1px solid #dedede;border-radius:18px"><tr>
<td class="panel" style="padding:32px 38px;font:400 16px/1.6 ${sans};text-align:left;color:#202020;overflow-wrap:anywhere;word-break:break-word">
<!-- LOK OFFICIAL LOGO HEADER -->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td><img width="64" height="64" src="${logo}" alt="LOK" style="display:block;border:0"></td><td align="right" style="font-size:12px;color:#585858">L.O.K &nbsp; / &nbsp; Account</td></tr></table>
<div style="border-top:1px solid #dedede;margin:20px 0 28px">&nbsp;</div>
<h1 class="title" style="font:400 40px/1.12 ${serif};letter-spacing:-.8px;color:#090909;margin:0 0 18px">${escapeHtml(heading)}</h1>
${payload.template === 'welcome' ? '' : `<p style="margin:0 0 14px">${escapeHtml(greeting)}</p>`}
${parts.join('\n')}
<div style="font-size:14px;margin:28px 0 24px">The LOK Team</div>
<div style="border-top:1px solid #dedede;padding-top:20px;font-size:12px;color:#585858;line-height:1.8">
Need help? ${link('/help','Help Center')} &nbsp;·&nbsp; ${link('/security','Security')} &nbsp;·&nbsp; ${link('/privacy','Privacy')}<br>
<a href="mailto:${LOK_OFFICIAL_EMAIL}" style="color:#585858">${LOK_OFFICIAL_EMAIL}</a><br>
Lock. Organize. Keep.
</div>
</td></tr></table></td></tr></table></body></html>`;
  const text = [heading, ...plain, 'The LOK Team', 'Help Center: ' + SITE + '/help',
    'Support: ' + LOK_OFFICIAL_EMAIL, 'Lock. Organize. Keep.'].join('\n\n');
  return { subject, html, text };
}
