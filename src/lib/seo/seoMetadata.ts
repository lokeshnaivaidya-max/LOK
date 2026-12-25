const SHARE_ALT = 'L.O.K password manager — Your entire digital life. White lettering on black with the L.O.K logo.';
export const PRODUCTION_ORIGIN = 'https://lok-snowy.vercel.app';
export const SITE_NAME = 'L.O.K';
export const SITE_TAGLINE = 'Lock. Organize. Keep.';
export const OFFICIAL_EMAIL = 'lokvaultsafe@gmail.com';
export const REPOSITORY_URL = 'https://github.com/lokeshnaivaidya-max/LOK';
export const OG_IMAGE_URL = `${PRODUCTION_ORIGIN}/brand/og-lok-v2.png`;
export const LOGO_URL = `${PRODUCTION_ORIGIN}/brand/logo.png`;

export type PublicIndexableRoute =
  | '/'
  | '/security'
  | '/help'
  | '/generator'
  | '/privacy'
  | '/terms'
  | '/cookies'
  | '/disclaimer'
  | '/acceptable-use'
  | '/copyright'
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
  '/generator',
  '/privacy',
  '/terms',
  '/cookies',
  '/disclaimer',
  '/acceptable-use',
  '/copyright',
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
      'L.O.K (LOK) is a browser-based password manager that encrypts vault entries on your device before syncing them. You can store website logins, developer API keys, Wi-Fi passwords, payment card summaries (without card security codes), private notes, and custom collections.',
    relatedLinks: [
      { label: 'Security & privacy', to: '/security' },
      { label: 'Home', to: '/' },
    ],
  },
  {
    id: 'what-does-lok-stand-for',
    number: '02',
    question: 'What does LOK stand for?',
    answer:
      'LOK stands for Lock. Organize. Keep. — representing on-device protection before cloud sync, calm organization without clutter, and fast local search for your saved accounts.',
    relatedLinks: [{ label: 'Home', to: '/' }],
  },
  {
    id: 'what-is-a-personal-password-manager',
    number: '03',
    question: 'What is a personal password manager?',
    answer:
      'A personal password manager helps you create strong unique passwords and keep logins, API keys, and private notes in one encrypted vault so you never need to reuse passwords or keep plain text lists.',
    relatedLinks: [{ label: 'Security & privacy', to: '/security' }],
  },
  {
    id: 'how-lok-stores-passwords',
    number: '04',
    question: 'How does LOK store passwords?',
    answer:
      'LOK encrypts your credential details—including titles, usernames, emails, websites, passwords, API keys, and private notes—on your device before syncing protected records to your private cloud account. Card security codes (CVVs) are never stored.',
    relatedLinks: [
      { label: 'Privacy Policy', to: '/privacy' },
      { label: 'Security & privacy', to: '/security' },
    ],
  },
  {
    id: 'how-lok-encryption-works',
    number: '05',
    question: 'How does LOK protect my data?',
    answer:
      'Your passwords and private information are protected on your device before they are synchronized. Unlock your vault with your passphrase. If you forget it, verify your account and email code, then use an enrolled compatible device passkey with the original browser storage or an offline Personal Recovery Key.',
    relatedLinks: [{ label: 'Security & privacy', to: '/security' }],
  },
  {
    id: 'store-api-keys-and-notes',
    number: '06',
    question: 'Can I store API keys and private notes?',
    answer:
      'Yes. LOK includes dedicated encrypted categories for Developer accounts, API keys, Wi-Fi networks, Email accounts, Banking, Payment card summaries (excluding CVVs), Education, Social, Gaming, Personal records, Secure Notes, and your own custom collections.',
    relatedLinks: [{ label: 'Terms of Use', to: '/terms' }],
  },
  {
    id: 'how-to-create-account',
    number: '07',
    question: 'How do I create a LOK account?',
    answer:
      'Sign in using Google or GitHub on the sign-in page, then set a separate personal Vault Passphrase during setup. Google or GitHub authenticates your account; it does not receive your vault passphrase or decrypt your saved items.',
    relatedLinks: [{ label: 'Privacy Policy', to: '/privacy' }],
  },
  {
    id: 'multi-device-access',
    number: '08',
    question: 'Can I access my vault from multiple devices?',
    answer:
      'Yes. LOK works across modern desktop and mobile web browsers. Sign in with the same Google or GitHub account on another device and enter your personal Vault Passphrase to unlock your synced entries.',
    relatedLinks: [{ label: 'Terms of Use', to: '/terms' }],
  },
  {
    id: 'forgot-vault-passphrase',
    number: '09',
    question: 'What happens if I forget my vault passphrase?',
    answer:
      'LOK cannot decrypt your vault or recover a forgotten passphrase for you. Instead, select "Forgot your passphrase?" on the unlock screen: sign in with Google or GitHub, verify a 6-digit email code (plus your authenticator app code if turned on), and use your previously enrolled compatible device passkey (with the original browser storage) or offline Personal Recovery Key to set a new passphrase without losing saved entries. Email codes alone never unlock your vault; if the passphrase and all recovery methods are lost, you cannot decrypt those records. A previously exported encrypted backup plus its separate backup passphrase may let you restore its contents. Otherwise, a Vault Reset permanently deletes the existing vault and starts fresh.',
    relatedLinks: [
      { label: 'Disclaimer', to: '/disclaimer' },
      { label: 'Security & privacy', to: '/security' },
    ],
  },
  {
    id: 'contact-support',
    number: '10',
    question: 'How can I contact LOK support?',
    answer:
      'Email lokvaultsafe@gmail.com or visit the Contact page for support questions, privacy requests, or private security reports. Never include passwords, API keys, verification codes, recovery keys, or your vault passphrase in support messages.',
    relatedLinks: [{ label: 'Contact & Support', to: '/contact' }],
  },
  {
    id: 'delete-account-and-data',
    number: '11',
    question: 'How can I delete my account and stored data?',
    answer:
      'In Settings, you can reset your encrypted vault while keeping your sign-in account, or use Permanent Account Deletion (confirmed by a 6-digit email verification code and confirmation phrase) to permanently erase your encrypted vault, device sessions, security activity log, and user account.',
    relatedLinks: [
      { label: 'Privacy Policy', to: '/privacy' },
      { label: 'Contact & Support', to: '/contact' },
    ],
  },
  {
    id: 'two-factor-authentication',
    number: '12',
    question: 'Does LOK support two-factor authentication?',
    answer:
      'Yes. In Settings -> Security, you can connect any standard authenticator app using a QR code generated privately inside your browser. When turned on, your authenticator code is checked before unlocking your vault, recovering your passphrase, or deleting your account.',
    relatedLinks: [{ label: 'Security & privacy', to: '/security' }],
  },
  {
    id: 'import-passwords',
    number: '13',
    question: 'Can I import passwords from Chrome, Edge, Firefox, Bitwarden, or 1Password?',
    answer:
      'Yes. Open Import inside your vault or go to Settings -> Backups & import to preview and import CSV or JSON exports directly in your browser with duplicate detection and automatic service icons. Remember to delete the unencrypted export file afterward.',
    relatedLinks: [{ label: 'Privacy Policy', to: '/privacy' }],
  },
  {
    id: 'breach-check-privacy',
    number: '14',
    question: 'How does the exposed password check keep my passwords private?',
    answer:
      'Inside Security Center, the optional exposed password check scans your passwords without ever sending your actual passwords or full identifiers over the internet.',
    relatedLinks: [{ label: 'Security & privacy', to: '/security' }],
  },
];

const ROUTE_SEO_MAP: Record<AnySeoRoute, RouteSeoSpec> = {
  '/': {
    route: '/',
    indexable: true,
    title: 'L.O.K — Password Manager & Encrypted Vault',
    description:
      'Keep passwords, private notes and recovery codes in one encrypted vault with L.O.K. Sign in with Google or GitHub and unlock your vault with a passphrase.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/`,
    robots: 'index, follow',
    ogType: 'website',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Home',
    changefreq: 'weekly',
    priority: '1.0',
    sourceFiles: [
      'src/components/landing/LandingPage.tsx',
      'src/components/landing/story.css',
      'src/lib/seo/home.ts',
      'public/brand/og-lok-v2.png',
      'src/lib/seo/seoMetadata.ts',
    ],
  },
  '/security': {
    route: '/security',
    indexable: true,
    title: 'Security & Privacy — L.O.K',
    description:
      'Your privacy comes first. Learn how LOK protects passwords, API keys, and private notes on your device before syncing across devices.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/security`,
    robots: 'index, follow',
    ogType: 'article',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Security',
    changefreq: 'monthly',
    priority: '0.8',
    sourceFiles: ['src/components/legal/LegalPages.tsx', 'SECURITY.md'],
  },
  '/help': {
    route: '/help',
    indexable: true,
    title: 'Help Center & Answers — L.O.K',
    description:
      'Answers to common questions about LOK, on-device protection, Google and GitHub sign-in, syncing across devices, backups, and vault recovery.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/help`,
    robots: 'index, follow',
    ogType: 'website',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Help Center',
    changefreq: 'monthly',
    priority: '0.8',
    sourceFiles: ['src/components/help/HelpPage.tsx', 'src/lib/seo/seoMetadata.ts'],
  },
  '/generator': {
    route: '/generator', indexable: true,
    title: 'Free Password Generator — L.O.K',
    description: 'Generate random passwords and passphrases locally in your browser with L.O.K, without signing in.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/generator`, robots: 'index, follow',
    ogType: 'website', ogImageAlt: SHARE_ALT, breadcrumbName: 'Password Generator',
    changefreq: 'monthly', priority: '0.8',
    sourceFiles: ['src/components/vault/PublicGeneratorPage.tsx', 'src/lib/crypto/passwordGenerator.ts'],
  },
  '/privacy': {
    route: '/privacy',
    indexable: true,
    title: 'Privacy Policy — L.O.K',
    description:
      'Learn how LOK separates your encrypted vault records from basic account information across Google, GitHub, Supabase, and Vercel.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/privacy`,
    robots: 'index, follow',
    ogType: 'article',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Privacy Policy',
    changefreq: 'monthly',
    priority: '0.7',
    sourceFiles: ['src/lib/legal/legalContent.ts', 'src/components/legal/LegalPages.tsx'],
  },
  '/terms': {
    route: '/terms',
    indexable: true,
    title: 'Terms of Use — L.O.K',
    description:
      'Review the Terms of Use governing personal encrypted vault accounts, passphrase responsibility, backups, and third-party service boundaries on LOK.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/terms`,
    robots: 'index, follow',
    ogType: 'article',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Terms of Use',
    changefreq: 'monthly',
    priority: '0.7',
    sourceFiles: ['src/lib/legal/legalContent.ts', 'src/components/legal/LegalPages.tsx'],
  },
  '/cookies': {
    route: '/cookies',
    indexable: true,
    title: 'Cookie Policy & Browser Storage — L.O.K',
    description:
      'See how LOK uses essential browser storage for sign-in, themes, and consent choices, and optional public-page analytics without third-party scripts or tracking cookies.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/cookies`,
    robots: 'index, follow',
    ogType: 'article',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Cookie Policy',
    changefreq: 'monthly',
    priority: '0.6',
    sourceFiles: ['src/components/legal/LegalPages.tsx', 'src/lib/privacy/cookieConsent.ts'],
  },
  '/disclaimer': {
    route: '/disclaimer',
    indexable: true,
    title: 'Disclaimer & Vault Boundaries — L.O.K',
    description:
      'Understand practical software limitations, encrypted backup practices, non-affiliation notices, and permanent access loss risks for forgotten passphrases.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/disclaimer`,
    robots: 'index, follow',
    ogType: 'article',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Disclaimer',
    changefreq: 'monthly',
    priority: '0.6',
    sourceFiles: ['src/lib/legal/legalContent.ts', 'src/components/legal/LegalPages.tsx'],
  },
  '/acceptable-use': {
    route: '/acceptable-use',
    indexable: true,
    title: 'Acceptable Use Policy — L.O.K',
    description:
      'Guidelines for lawful, responsible use of the LOK web application, cloud storage, and notification services.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/acceptable-use`,
    robots: 'index, follow',
    ogType: 'article',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Acceptable Use Policy',
    changefreq: 'monthly',
    priority: '0.6',
    sourceFiles: ['src/lib/legal/legalContent.ts', 'src/components/legal/LegalPages.tsx'],
  },
  '/copyright': {
    route: '/copyright',
    indexable: true,
    title: 'Copyright & Intellectual Property — L.O.K',
    description:
      'Copyright ownership, original brand asset protection, source-code restrictions, third-party acknowledgments, and copyright infringement reporting for LOK.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/copyright`,
    robots: 'index, follow',
    ogType: 'article',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Copyright & IP',
    changefreq: 'monthly',
    priority: '0.7',
    sourceFiles: ['src/lib/legal/legalContent.ts', 'src/components/legal/LegalPages.tsx'],
  },
  '/contact': {
    route: '/contact',
    indexable: true,
    title: 'Contact & Support — L.O.K',
    description:
      'Contact the LOK support team at lokvaultsafe@gmail.com for product questions, privacy requests, or private security disclosures.',
    canonicalUrl: `${PRODUCTION_ORIGIN}/contact`,
    robots: 'index, follow',
    ogType: 'website',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Contact',
    changefreq: 'monthly',
    priority: '0.7',
    sourceFiles: ['src/components/legal/LegalPages.tsx'],
  },
  '/auth': {
    route: '/auth',
    indexable: false,
    title: 'Sign In — L.O.K',
    description: 'Sign in with Google or GitHub to access your personal encrypted LOK vault.',
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Sign In',
    sourceFiles: ['src/components/auth/AuthPage.tsx'],
  },
  '/auth/callback': {
    route: '/auth/callback',
    indexable: false,
    title: 'Completing Sign-In — L.O.K',
    description: 'Completing sign-in verification for LOK.',
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Authentication Callback',
    sourceFiles: ['src/components/auth/AuthCallbackPage.tsx'],
  },
  '/onboarding': {
    route: '/onboarding',
    indexable: false,
    title: 'Initialize Vault — L.O.K',
    description: 'Create your local zero-knowledge vault passphrase for LOK.',
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Onboarding',
    sourceFiles: ['src/components/vault/OnboardingPage.tsx'],
  },
  '/vault': {
    route: '/vault',
    indexable: false,
    title: 'Encrypted Vault — L.O.K',
    description: 'Private zero-knowledge credential vault workspace.',
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Vault',
    sourceFiles: ['src/components/vault/VaultDashboard.tsx'],
  },
  '/settings': {
    route: '/settings',
    indexable: false,
    title: 'Vault Settings — L.O.K',
    description: 'Manage local vault passphrase, encrypted backups, and preferences in LOK.',
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Settings',
    sourceFiles: ['src/components/vault/SettingsPage.tsx'],
  },
  '/403': {
    route: '/403',
    indexable: false,
    title: 'Access Denied (403) — L.O.K',
    description: 'This section is restricted to the authenticated owner account.',
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Access Denied',
    sourceFiles: ['src/components/errors/ErrorPage.tsx'],
  },
  '/offline': {
    route: '/offline',
    indexable: false,
    title: 'Network Offline — L.O.K',
    description: 'Internet connectivity is unavailable for encrypted cloud synchronization.',
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImageAlt: SHARE_ALT,
    breadcrumbName: 'Offline',
    sourceFiles: ['src/components/errors/ErrorPage.tsx'],
  },
  '/not-found': {
    route: '/not-found',
    indexable: false,
    title: 'Page Not Found (404) — L.O.K',
    description: 'The requested LOK page could not be found.',
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImageAlt: SHARE_ALT,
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
    name: SITE_NAME,
    alternateName: 'LOK',
    description: ROUTE_SEO_MAP['/'].description,
    inLanguage: 'en',
    publisher: { '@id': `${PRODUCTION_ORIGIN}/#organization` },
  };

  const webAppNode = {
    '@type': 'WebApplication',
    '@id': `${PRODUCTION_ORIGIN}/#webapp`,
    name: SITE_NAME,
    alternateName: 'LOK',
    slogan: SITE_TAGLINE,
    url: `${PRODUCTION_ORIGIN}/`,
    applicationCategory: 'SecurityApplication',
    operatingSystem: 'Web browser',
    browserRequirements: 'Modern web browser with Web Crypto support',
    description:
      'Personal encrypted password manager and digital vault for passwords, API keys, Wi-Fi passwords, card summaries, and private notes protected on your device.',
    image: OG_IMAGE_URL,
    featureList: [
      'On-device encryption before cloud synchronization',
      'Personal vault passphrase and offline Personal Recovery Kits',
      'Google and GitHub sign-in with optional authenticator app two-factor protection',
      'Fast local search (Cmd/Ctrl+K) and encrypted password history',
      'Strong password and passphrase generator',
      'Password health center with private exposed password checks',
      'Private browser CSV/JSON import and encrypted offline backups',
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

  graph.push(webAppNode);
  if (route === '/') pageNode.mainEntity = { '@id': webAppNode['@id'] };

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
