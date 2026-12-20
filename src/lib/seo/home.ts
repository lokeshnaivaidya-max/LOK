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
    'Your browser encrypts vault entries before uploading them. When you unlock the vault, your device decrypts those entries locally.',
  ],
  [
    'What if I forget my passphrase?',
    'Save your Personal Recovery Key somewhere safe outside your vault during setup. To recover access, verify your email and use that key. An email code alone cannot unlock your vault.',
  ],
  [
    'What if I lose a device?',
    'From a device you trust, review your active sessions and revoke the lost device’s session. Change any passwords you think may have been exposed.',
  ],
] as const;
