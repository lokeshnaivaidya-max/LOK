export const HEADLINE = ['Your entire', 'digital life.'] as const;
export const INTRO =
  'Keep passwords, private notes and recovery codes in one encrypted vault. Unlock it with a single passphrase.';
export const STEPS = [
  [
    'Set up your vault',
    'Sign in with Google or GitHub, then create a vault passphrase. Your account gets you signed in. Your passphrase unlocks your saved items.',
  ],
  [
    'Save your first login',
    'Choose a site, enter your username and save your password. For a new account, generate a unique password and use it when you register.',
  ],
  [
    'Find what you need',
    'Search for a service by name to find its login. Keep private notes, API keys and backup codes in the same vault.',
  ],
] as const;
export const ANSWERS = [
  [
    'What gets synced?',
    'Your browser encrypts passwords, notes and other vault entries before uploading them. Only the encrypted entries and information needed to sync them are stored on our servers.',
  ],
  [
    'What if I forget my passphrase?',
    'Sign in with your usual account, complete two-factor authentication if enabled, choose "Forgot your passphrase?", verify the email code, then use your previously enrolled device passkey or offline recovery key to set a new passphrase without losing saved items. Device recovery requires a compatible passkey and the original browser data. An email code alone cannot unlock the vault. If you lose your passphrase and all recovery options, LOK cannot recover your encrypted records; a separately encrypted backup and its backup passphrase may let you restore them.',
  ],
  [
    'What if I lose a device?',
    'Sign in with the same Google or GitHub account on another trusted device, complete two-factor authentication if enabled, and enter your vault passphrase. Use Sign out other sessions in Settings to revoke access from the missing device. If it was unlocked, change any credentials that may have been exposed.',
  ],
  [
    'Can Google or GitHub unlock my vault?',
    'No. Google or GitHub verifies your account identity. A separate vault passphrase unlocks your encrypted saved items locally; signing in alone does not decrypt them.',
  ],
] as const;

export const SECURITY_WHITEPAPER_URL = 'https://github.com/lokeshnaivaidya-max/LOK/blob/main/docs/SECURITY_WHITEPAPER.md';
export const PUBLIC_SOURCE_URL = 'https://github.com/lokeshnaivaidya-max/LOK';
