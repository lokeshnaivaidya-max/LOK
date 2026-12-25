import fs from 'node:fs';
import path from 'node:path';

export function checkClientAssets(directory: string): void {
  const secrets = [
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'VITE_SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_SECRET_KEY',
    'GMAIL_SMTP_APP_PASSWORD',
    'LOK_EMAIL_INTERNAL_SECRET',
    'LOK_OTP_HMAC_SECRET',
    'LOK_INDEXNOW_TRIGGER_SECRET',
    'LOK_GA4_API_SECRET',
  ]
    .map((name) => process.env[name]?.trim())
    .filter((value): value is string => !!value && value.length >= 8);
  const token =
    /(?:ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{50,}|sk_live_[A-Za-z0-9]{20,}|sk-proj-[A-Za-z0-9_-]{40,}|sb_(?:publishable|secret)_[\w-]{12,}|-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----)/;
  for (const file of fs.readdirSync(directory, { recursive: true, withFileTypes: true })) {
    if (
      !file.isFile() ||
      !/\.(?:html?|[cm]?js|map|css|json|tsx?|jsx|txt|svg|xml|webmanifest)$/i.test(file.name)
    )
      continue;
    if (file.name.endsWith('.map'))
      throw new Error('Unexpected browser source map. Deployment stopped.');
    const body = fs.readFileSync(path.join(file.parentPath, file.name), 'utf8');
    if (secrets.some((value) => body.includes(value)) || token.test(body)) {
      throw new Error('Server credential found in browser assets. Deployment stopped.');
    }
  }
}
