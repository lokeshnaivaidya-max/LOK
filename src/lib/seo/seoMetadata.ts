export const PRODUCTION_ORIGIN = 'https://lok-snowy.vercel.app';
export const SITE_NAME = 'LOK';
export const SITE_TAGLINE = 'Lock. Organize. Keep.';
export const OFFICIAL_EMAIL = 'lokvaultsafe@gmail.com';
export const REPOSITORY_URL = 'https://github.com/lokeshnaivaidya-max/LOK';
export const OG_IMAGE_URL = `${PRODUCTION_ORIGIN}/brand/og-lok.png`;
export const LOGO_URL = `${PRODUCTION_ORIGIN}/brand/logo.png`;

export type PublicIndexableRoute =
  | '/'
  | '/security'
  | '/help'
  | '/privacy'
  | '/terms'
  | '/cookies'
  | '/disclaimer'
  | '/acceptable-use'
  | '/contact';

export type NonIndexableRoute =
  | '/auth'
  | '/auth/callback'
  | '/onboarding'
  | '/vault'
  | '/settings'
  | '/403'
  | '/offline'
  | '/not-found';

export type AnySeoRoute = PublicIndexableRoute | NonIndexableRoute;

export const PUBLIC_INDEXABLE_ROUTES: readonly PublicIndexableRoute[] = [
  '/',
  '/security',
  '/help',
  '/privacy',
  '/terms',
  '/cookies',
  '/disclaimer',
  '/acceptable-use',
  '/contact',
] as const;

export const NON_INDEXABLE_ROUTES: readonly NonIndexableRoute[] = [
  '/auth',
  '/auth/callback',
  '/onboarding',
  '/vault',
  '/settings',
  '/403',
  '/offline',
  '/not-found',
] as const;

export interface RouteSeoSpec {
  route: AnySeoRoute;
  indexable: boolean;
  title: string;
  description: string;
  canonicalUrl: string | null;
  robots: 'index, follow' | 'noindex, nofollow';
  ogType: 'website' | 'article';
  ogImageAlt: string;
  breadcrumbName: string;
  changefreq?: 'weekly' | 'monthly';
  priority?: string;
  sourceFiles: string[];
}

export interface HelpQuestionAnswer {
  id: string;
  number: string;
  question: string;
  answer: string;
  relatedLinks: Array<{ label: string; to: PublicIndexableRoute }>;
}

export const HELP_QA_ITEMS: readonly HelpQuestionAnswer[] = [
  {
    id: 'what-is-lok',
    number: '01',
    question: 'What is LOK?',
    answer:
      'LOK is a browser-based personal zero-knowledge password manager and encrypted digital vault for storing website logins, developer API keys, Wi-Fi passwords, payment card summaries (without CVV security codes), private notes, and custom collections.',
    relatedLinks: [
      { label: 'Security architecture', to: '/security' },
      { label: 'Home', to: '/' },
    ],
  },
  {
    id: 'what-does-lok-stand-for',
    number: '02',
    question: 'What does LOK stand for?',
    answer:
      'LOK stands for Lock. Organize. Keep. — representing client-side encryption before cloud storage, structured collections without clutter, and fast in-memory access to your credentials.',
    relatedLinks: [{ label: 'Home', to: '/' }],
  },
  {
    id: 'what-is-a-personal-password-manager',
    number: '03',
    question: 'What is a personal password manager?',
    answer:
      'A personal password manager is a secure utility that generates strong unique passwords and stores your logins, API tokens, and private notes in an encrypted vault so you do not have to reuse passwords or keep plaintext lists.',
    relatedLinks: [{ label: 'Security architecture', to: '/security' }],
  },
  {
    id: 'how-lok-stores-passwords',
    number: '04',
    question: 'How does LOK store passwords?',
    answer:
      'LOK encrypts your credential fields—including titles, usernames, emails, URLs, passwords, API keys, and private notes—inside your browser before syncing ciphertext rows to Supabase PostgreSQL protected by Row Level Security. Payment card CVV security codes are never stored.',
    relatedLinks: [
      { label: 'Privacy Policy', to: '/privacy' },
      { label: 'Security architecture', to: '/security' },
    ],
  },
  {
    id: 'how-lok-encryption-works',
    number: '05',
    question: 'How does LOK encryption work?',
    answer:
      'During vault setup, your browser generates a random 256-bit Vault Encryption Key (VEK) and wraps it locally with a key derived from your vault passphrase using 600,000 iterations of PBKDF2-HMAC-SHA256 and a random 128-bit salt. Each record is encrypted with AES-256-GCM, a fresh 96-bit IV, and authenticated additional data (AAD) bound to your user ID and record ID.',
    relatedLinks: [{ label: 'Security architecture', to: '/security' }],
  },
  {
    id: 'store-api-keys-and-notes',
    number: '06',
    question: 'Can I store API keys and private notes?',
    answer:
      'Yes. LOK includes dedicated encrypted categories for Developer credentials, API keys, Wi-Fi networks, Email accounts, Banking, Payment card summaries (excluding CVVs), Education, Social, Gaming, Personal records, Secure Notes, and user-created custom collections.',
    relatedLinks: [{ label: 'Terms of Use', to: '/terms' }],
  },
  {
    id: 'how-to-create-account',
    number: '07',
    question: 'How do I create a LOK account?',
    answer:
      'Sign in using Google OAuth or GitHub OAuth via PKCE on the sign-in page, then set a separate local Vault Passphrase during onboarding. LOK uses Google and GitHub OAuth only and does not use separate password-based account registration.',
    relatedLinks: [{ label: 'Privacy Policy', to: '/privacy' }],
  },
  {
    id: 'multi-device-access',
    number: '08',
    question: 'Can I access my vault from multiple devices?',
    answer:
      'Yes. LOK runs in modern desktop and mobile web browsers. Sign in with the same Google or GitHub account on another device and enter your local Vault Passphrase to unwrap your key and decrypt your synced records, protected by optimistic revision conflict checks.',
    relatedLinks: [{ label: 'Terms of Use', to: '/terms' }],
  },
  {
    id: 'forgot-vault-passphrase',
    number: '09',
    question: 'What happens if I forget my vault passphrase?',
    answer:
      'LOK cannot decrypt your vault or recover a forgotten passphrase for you. Instead, use "Forgot your passphrase?" on the unlock screen: sign in with Google or GitHub, verify a 6-digit email OTP (and TOTP two-factor code if enabled), and enter your 256-bit Personal Recovery Key to unwrap your Vault Encryption Key locally and set a new passphrase without losing saved entries. Email OTP alone never decrypts your vault; if both your passphrase and Personal Recovery Key are lost, only an exported encrypted .lok-backup.json archive or an explicit destructive Vault Reset is available.',
    relatedLinks: [
      { label: 'Disclaimer', to: '/disclaimer' },
      { label: 'Security architecture', to: '/security' },
    ],
  },
  {
    id: 'contact-support',
    number: '10',
    question: 'How can I contact LOK support?',
    answer:
      'Email lokvaultsafe@gmail.com or visit the Contact page for support inquiries, privacy requests, or private vulnerability reports. Never include passwords, API keys, OTPs, recovery keys, or your vault passphrase in support messages.',
    relatedLinks: [{ label: 'Contact & Support', to: '/contact' }],
  },
  {
    id: 'delete-account-and-data',
    number: '11',
    question: 'How can I delete my account and stored data?',
    answer:
      'In Settings, you can reset your encrypted vault while keeping your OAuth login, or run Permanent Account Deletion (verified by 6-digit email OTP and confirmation phrase) to permanently remove your encrypted vault, device sessions, security logs, and user account record.',
    relatedLinks: [
      { label: 'Privacy Policy', to: '/privacy' },
      { label: 'Contact & Support', to: '/contact' },
    ],
  },
  {
    id: 'two-factor-authentication',
    number: '12',
    question: 'Does LOK support two-factor authentication (TOTP MFA)?',
    answer:
      'Yes. In Settings -> Security, enroll any standard TOTP authenticator app using a QR code generated completely offline inside your browser. When enabled, Supabase Auth and PostgreSQL RLS enforce AAL2 verification before unlocking vault configs, requesting recovery OTPs, or deleting your account.',
    relatedLinks: [{ label: 'Security architecture', to: '/security' }],
  },
  {
    id: 'import-passwords',
    number: '13',
    question: 'Can I import passwords from Chrome, Edge, Firefox, Bitwarden, or 1Password?',
    answer:
      'Yes. Open Import in the vault header or Settings -> Backups & import to preview and import CSV or Bitwarden JSON exports locally in your browser with duplicate detection and automatic local brand mapping. Remember to securely delete the unencrypted export file afterward.',
    relatedLinks: [{ label: 'Privacy Policy', to: '/privacy' }],
  },
  {
    id: 'breach-check-privacy',
    number: '14',
    question: 'How does the compromised password check work privately?',
    answer:
      'Inside Security Center, the optional Have I Been Pwned check computes SHA-1 hashes locally and sends only the first 5 hex characters (k-anonymity prefix) with response padding enabled. Plaintext passwords and full hashes never leave your browser.',
    relatedLinks: [{ label: 'Security architecture', to: '/security' }],
  },
];

const ROUTE_SEO_MAP: Record<AnySeoRoute, RouteSeoSpec> = {
  '/': {
    route: '/',
    indexable: true,
    title: 'LOK — Personal Password Manager & Digital Vault',
    description:
      'Lock. Organize. Keep. Manage passwords, API keys, private notes and digital credentials in your personal encrypted vault with LOK.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/`,
    robots: 'index, follow',
    ogType: 'website',
    ogImageAlt: 'LOK — Lock. Organize. Keep. Personal zero-knowledge password manager',
    breadcrumbName: 'Home',
    changefreq: 'weekly',
    priority: '1.0',
    sourceFiles: [
      'src/components/landing/LandingPage.tsx',
      'src/components/landing/EditorialFooter.tsx',
      'src/lib/seo/seoMetadata.ts',
    ],
  },
  '/security': {
    route: '/security',
    indexable: true,
    title: 'Security Architecture & Encryption — LOK',
    description:
      'Explore how LOK protects passwords, API keys, and private notes using client-side PBKDF2-SHA256 key wrapping, AES-256-GCM, and Supabase Row Level Security.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/security`,
    robots: 'index, follow',
    ogType: 'article',
    ogImageAlt: 'LOK Security Architecture — Client-side AES-256-GCM encryption',
    breadcrumbName: 'Security',
    changefreq: 'monthly',
    priority: '0.8',
    sourceFiles: ['src/components/legal/LegalPages.tsx', 'SECURITY.md'],
  },
  '/help': {
    route: '/help',
    indexable: true,
    title: 'Help Center & Answers — LOK',
    description:
      'Answers to common questions about LOK, client-side AES-256-GCM encryption, Google and GitHub sign-in, multi-device sync, backups, and vault recovery.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/help`,
    robots: 'index, follow',
    ogType: 'website',
    ogImageAlt: 'LOK Help Center — Answers about encryption, backups, and vault access',
    breadcrumbName: 'Help Center',
    changefreq: 'monthly',
    priority: '0.8',
    sourceFiles: ['src/components/help/HelpPage.tsx', 'src/lib/seo/seoMetadata.ts'],
  },
  '/privacy': {
    route: '/privacy',
    indexable: true,
    title: 'Privacy Policy — LOK',
    description:
      'Learn how LOK separates zero-knowledge encrypted vault payloads from operational account metadata across Google OAuth, GitHub OAuth, Supabase, and Vercel.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/privacy`,
    robots: 'index, follow',
    ogType: 'article',
    ogImageAlt: 'LOK Privacy Policy — Ciphertext vs operational metadata',
    breadcrumbName: 'Privacy Policy',
    changefreq: 'monthly',
    priority: '0.7',
    sourceFiles: ['src/lib/legal/legalContent.ts', 'src/components/legal/LegalPages.tsx'],
  },
  '/terms': {
    route: '/terms',
    indexable: true,
    title: 'Terms of Use — LOK',
    description:
      'Review the Terms of Use governing personal encrypted vault accounts, passphrase responsibility, backups, and third-party service boundaries on LOK.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/terms`,
    robots: 'index, follow',
    ogType: 'article',
    ogImageAlt: 'LOK Terms of Use',
    breadcrumbName: 'Terms of Use',
    changefreq: 'monthly',
    priority: '0.7',
    sourceFiles: ['src/lib/legal/legalContent.ts', 'src/components/legal/LegalPages.tsx'],
  },
  '/cookies': {
    route: '/cookies',
    indexable: true,
    title: 'Cookie Policy & Browser Storage — LOK',
    description:
      'Inspect the exact browser storage keys LOK uses for OAuth PKCE sessions, theme state, and consent choices, with zero analytics or advertising cookies.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/cookies`,
    robots: 'index, follow',
    ogType: 'article',
    ogImageAlt: 'LOK Cookie Policy and Browser Storage',
    breadcrumbName: 'Cookie Policy',
    changefreq: 'monthly',
    priority: '0.6',
    sourceFiles: ['src/components/legal/LegalPages.tsx', 'src/lib/privacy/cookieConsent.ts'],
  },
  '/disclaimer': {
    route: '/disclaimer',
    indexable: true,
    title: 'Disclaimer & Cryptography Boundaries — LOK',
    description:
      'Understand practical software limitations, encrypted backup practices, non-affiliation notices, and permanent access loss risks for forgotten passphrases.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/disclaimer`,
    robots: 'index, follow',
    ogType: 'article',
    ogImageAlt: 'LOK Disclaimer',
    breadcrumbName: 'Disclaimer',
    changefreq: 'monthly',
    priority: '0.6',
    sourceFiles: ['src/lib/legal/legalContent.ts', 'src/components/legal/LegalPages.tsx'],
  },
  '/acceptable-use': {
    route: '/acceptable-use',
    indexable: true,
    title: 'Acceptable Use Policy — LOK',
    description:
      'Guidelines for lawful, responsible use of the LOK web application, Supabase backend, and transactional email infrastructure.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/acceptable-use`,
    robots: 'index, follow',
    ogType: 'article',
    ogImageAlt: 'LOK Acceptable Use Policy',
    breadcrumbName: 'Acceptable Use Policy',
    changefreq: 'monthly',
    priority: '0.6',
    sourceFiles: ['src/lib/legal/legalContent.ts', 'src/components/legal/LegalPages.tsx'],
  },
  '/contact': {
    route: '/contact',
    indexable: true,
    title: 'Contact & Support — LOK',
    description:
      'Contact the LOK support team at lokvaultsafe@gmail.com for product questions, privacy requests, or private security vulnerability disclosures.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/contact`,
    robots: 'index, follow',
    ogType: 'website',
    ogImageAlt: 'LOK Contact and Support',
    breadcrumbName: 'Contact',
    changefreq: 'monthly',
    priority: '0.7',
    sourceFiles: ['src/components/legal/LegalPages.tsx'],
  },
  '/auth': {
    route: '/auth',
    indexable: false,
    title: 'Sign In — LOK',
    description: 'Sign in with Google or GitHub OAuth to access your personal encrypted LOK vault.',
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImageAlt: 'LOK Sign In',
    breadcrumbName: 'Sign In',
    sourceFiles: ['src/components/auth/AuthPage.tsx'],
  },
  '/auth/callback': {
    route: '/auth/callback',
    indexable: false,
    title: 'Completing Sign-In — LOK',
    description: 'Completing OAuth PKCE authentication verification for LOK.',
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImageAlt: 'LOK Authentication Callback',
    breadcrumbName: 'Authentication Callback',
    sourceFiles: ['src/components/auth/AuthCallbackPage.tsx'],
  },
  '/onboarding': {
    route: '/onboarding',
    indexable: false,
    title: 'Initialize Vault — LOK',
    description: 'Create your local zero-knowledge vault passphrase for LOK.',
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImageAlt: 'LOK Vault Initialization',
    breadcrumbName: 'Onboarding',
    sourceFiles: ['src/components/vault/OnboardingPage.tsx'],
  },
  '/vault': {
    route: '/vault',
    indexable: false,
    title: 'Encrypted Vault — LOK',
    description: 'Private zero-knowledge credential vault workspace.',
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImageAlt: 'LOK Vault',
    breadcrumbName: 'Vault',
    sourceFiles: ['src/components/vault/VaultDashboard.tsx'],
  },
  '/settings': {
    route: '/settings',
    indexable: false,
    title: 'Vault Settings — LOK',
    description: 'Manage local vault passphrase, encrypted backups, and preferences in LOK.',
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImageAlt: 'LOK Vault Settings',
    breadcrumbName: 'Settings',
    sourceFiles: ['src/components/vault/SettingsPage.tsx'],
  },
  '/403': {
    route: '/403',
    indexable: false,
    title: 'Access Denied (403) — LOK',
    description: 'This section is restricted to the authenticated owner account.',
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImageAlt: 'LOK Access Denied',
    breadcrumbName: 'Access Denied',
    sourceFiles: ['src/components/errors/ErrorPage.tsx'],
  },
  '/offline': {
    route: '/offline',
    indexable: false,
    title: 'Network Offline — LOK',
    description: 'Internet connectivity is unavailable for encrypted cloud synchronization.',
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImageAlt: 'LOK Offline',
    breadcrumbName: 'Offline',
    sourceFiles: ['src/components/errors/ErrorPage.tsx'],
  },
  '/not-found': {
    route: '/not-found',
    indexable: false,
    title: 'Page Not Found (404) — LOK',
    description: 'The requested LOK page could not be found.',
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImageAlt: 'LOK 404 Page Not Found',
    breadcrumbName: 'Not Found',
    sourceFiles: ['src/components/errors/ErrorPage.tsx'],
  },
};

export function isPublicIndexableRoute(route: string): route is PublicIndexableRoute {
  return (PUBLIC_INDEXABLE_ROUTES as readonly string[]).includes(route);
}

export function getRouteSeoMetadata(route: AnySeoRoute, forceNoIndex = false): RouteSeoSpec {
  const spec = ROUTE_SEO_MAP[route] ?? ROUTE_SEO_MAP['/not-found'];
  if (!forceNoIndex) return spec;
  return {
    ...spec,
    indexable: false,
    robots: 'noindex, nofollow',
  };
}

export function buildStructuredDataGraph(route: AnySeoRoute): Record<string, unknown> | null {
  if (!isPublicIndexableRoute(route)) return null;
  const spec = ROUTE_SEO_MAP[route];

  const organizationNode = {
    '@type': 'Organization',
    '@id': `${PRODUCTION_ORIGIN}/#organization`,
    name: SITE_NAME,
    url: `${PRODUCTION_ORIGIN}/`,
    logo: {
      '@type': 'ImageObject',
      url: LOGO_URL,
      width: 1254,
      height: 1254,
    },
    sameAs: [REPOSITORY_URL],
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: OFFICIAL_EMAIL,
      url: `${PRODUCTION_ORIGIN}/contact`,
      availableLanguage: ['English'],
    },
  };

  const websiteNode = {
    '@type': 'WebSite',
    '@id': `${PRODUCTION_ORIGIN}/#website`,
    url: `${PRODUCTION_ORIGIN}/`,
    name: `${SITE_NAME} — ${SITE_TAGLINE}`,
    alternateName: SITE_NAME,
    description: ROUTE_SEO_MAP['/'].description,
    inLanguage: 'en',
    publisher: { '@id': `${PRODUCTION_ORIGIN}/#organization` },
  };

  const webAppNode = {
    '@type': 'WebApplication',
    '@id': `${PRODUCTION_ORIGIN}/#webapp`,
    name: SITE_NAME,
    alternateName: `${SITE_NAME} — ${SITE_TAGLINE}`,
    url: `${PRODUCTION_ORIGIN}/`,
    applicationCategory: 'SecurityApplication',
    operatingSystem: 'Web browser',
    browserRequirements: 'Modern web browser supporting Web Crypto API (AES-256-GCM and PBKDF2)',
    description:
      'Personal zero-knowledge password manager and digital vault for passwords, API keys, Wi-Fi secrets, card summaries, and private notes encrypted inside your browser.',
    screenshot: OG_IMAGE_URL,
    featureList: [
      'Client-side AES-256-GCM encryption before cloud storage',
      'PBKDF2-HMAC-SHA256 600,000-iteration local key wrapping and 256-bit Personal Recovery Kits',
      'Google and GitHub OAuth sign-in via PKCE plus AAL2 TOTP two-factor authentication',
      'In-memory local smart search (Cmd/Ctrl+K) and encrypted per-credential password history',
      'Cryptographic password and passphrase generator',
      'Password health center with optional k-anonymity breach range checks',
      'Client-side CSV/JSON password import and encrypted .lok-backup.json export',
    ],
    publisher: { '@id': `${PRODUCTION_ORIGIN}/#organization` },
  };

  const pageType = route === '/contact' ? 'ContactPage' : route === '/help' ? 'FAQPage' : 'WebPage';
  const pageNode: Record<string, unknown> = {
    '@type': pageType,
    '@id': `${spec.canonicalUrl}#webpage`,
    url: spec.canonicalUrl,
    name: spec.title,
    description: spec.description,
    inLanguage: 'en',
    isPartOf: { '@id': `${PRODUCTION_ORIGIN}/#website` },
    about: { '@id': `${PRODUCTION_ORIGIN}/#webapp` },
    primaryImageOfPage: {
      '@type': 'ImageObject',
      url: OG_IMAGE_URL,
      width: 1200,
      height: 630,
    },
  };

  if (route === '/help') {
    pageNode.mainEntity = HELP_QA_ITEMS.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    }));
  }

  const graph: Record<string, unknown>[] = [organizationNode, websiteNode, pageNode];

  if (route === '/' || route === '/security') {
    graph.push(webAppNode);
  }

  if (route !== '/') {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${spec.canonicalUrl}#breadcrumb`,
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: `${PRODUCTION_ORIGIN}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: spec.breadcrumbName,
          item: spec.canonicalUrl,
        },
      ],
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
