export interface LegalSection {
  id: string;
  number: string;
  title: string;
  paragraphs: string[];
}

export interface LegalDocumentSpec {
  kicker: string;
  title: string;
  subtitle: string;
  effectiveDate: string;
  lastUpdated: string;
  sections: LegalSection[];
  legalReviewNote: string;
}

export const LEGAL_EFFECTIVE_DATE = 'December 8, 2026';
export const LEGAL_UPDATED_DATE = 'December 8, 2026';

export const TERMS_DOCUMENT: LegalDocumentSpec = {
  kicker: 'TERMS OF USE',
  title: 'Clear terms for a personal vault.',
  subtitle:
    'These Terms of Use govern your access to and use of LOK (Lock. Organize. Keep.) hosted at lok-snowy.vercel.app.',
  effectiveDate: LEGAL_EFFECTIVE_DATE,
  lastUpdated: LEGAL_UPDATED_DATE,
  sections: [
    {
      id: 'acceptance',
      number: '01',
      title: 'Acceptance of Terms',
      paragraphs: [
        'By accessing, authenticating with, or storing data in LOK, you agree to be bound by these Terms of Use and our Privacy Policy, Cookie Policy, Disclaimer, and Acceptable Use Policy. If you do not agree to these terms, discontinue use of the service.',
      ],
    },
    {
      id: 'service-description',
      number: '02',
      title: 'Description of the Service',
      paragraphs: [
        'LOK is a personal, client-side encrypted credential manager for organizing logins, API keys, Wi-Fi secrets, payment card summaries (excluding CVV security codes), secure notes, and custom collections. Vault payloads are encrypted and decrypted strictly inside your browser using Web Crypto (PBKDF2-SHA256 and AES-256-GCM) before encrypted records are synchronized with Supabase PostgreSQL.',
      ],
    },
    {
      id: 'eligibility',
      number: '03',
      title: 'Account Eligibility',
      paragraphs: [
        'You must be legally capable of entering into a binding agreement in your jurisdiction to operate an account. Account access requires authentication through a valid Google or GitHub OAuth account controlled by you.',
      ],
    },
    {
      id: 'account-security',
      number: '04',
      title: 'Account Security Responsibilities',
      paragraphs: [
        'You are responsible for safeguarding access to your linked Google or GitHub account, maintaining two-factor authentication on your OAuth provider, securing devices where your vault is unlocked, and locking your vault when stepping away from shared hardware.',
      ],
    },
    {
      id: 'acceptable-use-ref',
      number: '05',
      title: 'Acceptable and Prohibited Usage',
      paragraphs: [
        'You agree to use LOK strictly for lawful personal credential management and to comply with our Acceptable Use Policy. You must not store stolen credentials, automate abuse, probe infrastructure without permission, or attempt to circumvent Supabase Row Level Security controls.',
      ],
    },
    {
      id: 'user-ownership',
      number: '06',
      title: 'User Ownership of Stored Credentials',
      paragraphs: [
        'You retain complete ownership and control of all credentials, notes, custom logos, and collections you store in LOK. LOK claims no ownership rights over your encrypted vault contents and cannot inspect or monetize plaintext records because decryption occurs exclusively on your device.',
      ],
    },
    {
      id: 'passphrase-responsibility',
      number: '07',
      title: 'Vault Passphrase & Recovery Key Responsibility',
      paragraphs: [
        'Your vault passphrase and Personal Recovery Key never cross the network in plaintext and are never stored by LOK or Supabase. LOK operates client-side key wrapping using PBKDF2-SHA256 for your passphrase and HKDF-SHA256 for your optional 256-bit Personal Recovery Key. You bear sole responsibility for memorizing your vault passphrase and storing your printed or downloaded Personal Recovery Kit safely offline.',
      ],
    },
    {
      id: 'encrypted-backups',
      number: '08',
      title: 'Encrypted Backups',
      paragraphs: [
        'You may export encrypted .lok-backup.json archives from Settings using a backup passphrase. Maintaining offline backups is strongly advised before rotating passphrases, clearing browser data, or deleting accounts.',
      ],
    },
    {
      id: 'suspension-termination',
      number: '09',
      title: 'Account Suspension & Termination',
      paragraphs: [
        'You may delete your encrypted vault and cease using LOK at any time through Settings or by deleting your account data. We reserve the right to restrict or suspend access if we detect abusive traffic, violation of our Acceptable Use Policy, or threats to infrastructure integrity.',
      ],
    },
    {
      id: 'intellectual-property',
      number: '10',
      title: 'Intellectual Property',
      paragraphs: [
        'LOK, its interface design, source code, original illustrations, and the official LOK brand logo remain the intellectual property of the LOK project and its contributors, subject to open-source licenses applicable to bundled libraries.',
      ],
    },
    {
      id: 'third-party-integrations',
      number: '11',
      title: 'Third-Party Service Integrations',
      paragraphs: [
        'LOK relies on Google OAuth and GitHub OAuth for authentication, Supabase for PostgreSQL encrypted record storage and auth sessions, Vercel for hosting and server-side email dispatch, and Gmail SMTP for transactional messages. Your use of third-party providers remains subject to their respective terms.',
        'Third-party brand names and logos shown inside credential lists act purely as visual identification helpers stored inside your encrypted vault and do not imply partnership or endorsement.',
      ],
    },
    {
      id: 'service-availability',
      number: '12',
      title: 'Service Availability',
      paragraphs: [
        'LOK aims to remain consistently accessible across desktop and mobile browsers, but uptime depends on third-party infrastructure including Vercel and Supabase. Planned maintenance or upstream outages may temporarily interrupt cloud synchronization.',
      ],
    },
    {
      id: 'service-changes',
      number: '13',
      title: 'Changes to the Service',
      paragraphs: [
        'Features, supported browsers, cryptographic parameters, and user interface flows may evolve over time to improve reliability and security. Breaking changes affecting encrypted backups or vault formats will preserve backwards-compatible decryption where feasible.',
      ],
    },
    {
      id: 'warranties-disclaimer',
      number: '14',
      title: 'Disclaimer of Warranties',
      paragraphs: [
        'To the fullest extent permitted by applicable law, LOK is provided "as is" and "as available" without implied warranties of merchantability, fitness for a particular purpose, uninterrupted operation, or error-free performance.',
      ],
    },
    {
      id: 'liability-limitation',
      number: '15',
      title: 'Limitation of Liability',
      paragraphs: [
        'To the extent permitted by applicable law, the operator of LOK shall not be liable for indirect, incidental, consequential, or special damages arising from temporary service downtime, upstream cloud outages, or loss of access caused by a forgotten vault passphrase.',
        'Nothing in these Terms limits or excludes liability for fraud, willful misconduct, gross negligence, death or personal injury caused by negligence, or any liability that cannot legally be excluded under applicable mandatory law.',
      ],
    },
    {
      id: 'data-loss-recovery',
      number: '16',
      title: 'Data Loss & Recovery Limitations',
      paragraphs: [
        'Because plaintext credentials, passphrases, and Personal Recovery Keys are never transmitted to or stored on LOK servers, email verification codes (OTPs) alone cannot decrypt your vault. If you lose both your vault passphrase and your Personal Recovery Key without an exported encrypted .lok-backup.json archive, stored credentials cannot be restored by support or administrative access.',
      ],
    },
    {
      id: 'consumer-rights',
      number: '17',
      title: 'Applicable Consumer Rights',
      paragraphs: [
        'Mandatory consumer protection rights and statutory remedies granted under the laws of your country or state of residence remain unaffected by these Terms whenever those provisions cannot be waived by agreement.',
      ],
    },
    {
      id: 'contact',
      number: '18',
      title: 'Contact Information',
      paragraphs: [
        'Questions regarding these Terms of Use may be sent to lokvaultsafe@gmail.com. Never include passwords, API keys, OTPs, or your vault passphrase in correspondence.',
      ],
    },
    {
      id: 'terms-changes',
      number: '19',
      title: 'Changes to These Terms',
      paragraphs: [
        'We may update these Terms of Use periodically and update the "Last updated" date at the top of this page. Continued use of LOK after updates take effect constitutes acceptance of the revised Terms to the extent permitted by law.',
      ],
    },
  ],
  legalReviewNote:
    'Legal review note: Governing law, dispute resolution venue, operator legal entity registration details, and physical legal notice address have intentionally not been fabricated and should be supplied following counsel review for your primary operating jurisdiction.',
};

export const PRIVACY_DOCUMENT: LegalDocumentSpec = {
  kicker: 'PRIVACY POLICY',
  title: 'Transparent separation between ciphertext and metadata.',
  subtitle:
    'LOK minimizes data exposure by encrypting vault contents in your browser while openly documenting the operational metadata required to run your account.',
  effectiveDate: LEGAL_EFFECTIVE_DATE,
  lastUpdated: LEGAL_UPDATED_DATE,
  sections: [
    {
      id: 'oauth-auth',
      number: '01',
      title: 'Google and GitHub Authentication',
      paragraphs: [
        'LOK authenticates users exclusively via Google OAuth and GitHub OAuth through Supabase Auth using Proof Key for Code Exchange (PKCE). Password-based account creation and unapproved third-party providers are not used.',
      ],
    },
    {
      id: 'oauth-data',
      number: '02',
      title: 'Information Received from OAuth Providers',
      paragraphs: [
        'When you sign in, your chosen OAuth provider supplies an account identifier, email address, display name (where configured), and provider name. This operational identity links encrypted vault rows strictly to your authenticated user ID.',
      ],
    },
    {
      id: 'supabase-usage',
      number: '03',
      title: 'Supabase Database Usage',
      paragraphs: [
        'Supabase hosts PostgreSQL tables storing your key-wrapping configuration (PBKDF2 salt, iteration count, wrapped Vault Encryption Key, wrap IV), encrypted vault items, encrypted custom collections, UI preferences, and optional non-sensitive security audit timestamps.',
        'PostgreSQL Row Level Security (RLS) restricts database read and write access solely to rows matching auth.uid() = user_id.',
      ],
    },
    {
      id: 'vercel-hosting',
      number: '04',
      title: 'Vercel Hosting',
      paragraphs: [
        'The compiled web application, official static logo assets, strict Content Security Policy headers, and server-side email dispatch endpoint (/api/send-email) are hosted on Vercel. Standard HTTP request logs (such as IP address, timestamp, and user agent) may be processed temporarily by Vercel edge infrastructure.',
      ],
    },
    {
      id: 'client-encryption',
      number: '05',
      title: 'Client-Side Vault Encryption',
      paragraphs: [
        'Your browser generates a random 256-bit Vault Encryption Key (VEK) and wraps it locally with a Key Encryption Key derived from your passphrase using 600,000 iterations of PBKDF2-HMAC-SHA256. Optionally, your Personal Recovery Key derives an independent wrapping key via HKDF-SHA256 inside browser memory so you can recover access locally without re-encrypting stored items. Every vault record (including encrypted per-entry password history) and collection is encrypted using AES-256-GCM with fresh 96-bit IVs and authenticated additional data.',
      ],
    },
    {
      id: 'ciphertext-vs-metadata',
      number: '06',
      title: 'Encrypted Credential Storage vs. Operational Metadata',
      paragraphs: [
        'LOK does not claim to collect zero data. Explicitly: your saved account titles, brand identifiers, usernames, passwords, password history entries, URLs, notes, and custom logos live inside encrypted AES-256-GCM ciphertext payloads that neither LOK nor Supabase can read.',
        'However, Supabase and LOK process operational account metadata—specifically your user ID, OAuth email/profile metadata, TOTP authenticator enrollment status, active browser session summaries (browser family, operating system, device type, timestamps), non-sensitive security audit events, record IDs, revision numbers, creation/update timestamps, deletion flags, and UI preferences.',
      ],
    },
    {
      id: 'browser-storage',
      number: '07',
      title: 'Browser Storage & Authentication Sessions',
      paragraphs: [
        'Your browser stores Supabase OAuth PKCE verifiers and session tokens (`sb-*-auth-token`), theme preference (`lok-theme-preference`), and cookie consent state (`lok-cookie-consent-v1`). Your unwrapped Vault Encryption Key and decrypted secrets remain strictly in volatile JavaScript memory and clear automatically on sign-out, lock, cross-tab lock signal, or inactivity timeout.',
      ],
    },
    {
      id: 'brand-recognition-privacy',
      number: '08',
      title: 'Brand Recognition & Privacy-Preserving Breach Checks',
      paragraphs: [
        'Service recognition and file imports (Chrome, Edge, Firefox, Bitwarden, 1Password CSV/JSON) run 100% locally inside your browser. LOK never transmits credential titles, website domains, imported files, or stored URLs to third-party servers. Optional compromised-password scans use k-anonymity range queries against Have I Been Pwned (sending only the first 5 uppercase hex characters of a SHA-1 password hash, never the full hash or password).',
      ],
    },
    {
      id: 'email-smtp',
      number: '09',
      title: 'Email Notifications, OTP Verification & Gmail SMTP',
      paragraphs: [
        'When configured by the deployment operator, transactional emails (one-time welcome notices, 6-digit HMAC-protected recovery/deletion OTPs, security alerts, and new-device notices) are sent from lokvaultsafe@gmail.com over encrypted Gmail SMTP via Vercel server-side functions. OTP codes are stored strictly as short-lived HMAC-SHA256 digests with single-use consumption and rate limits. Email payloads never carry vault passphrases, Personal Recovery Keys, or decrypted vault entries.',
      ],
    },
    {
      id: 'processing-purposes',
      number: '10',
      title: 'Data Processing Purposes',
      paragraphs: [
        'Operational metadata is processed solely to authenticate your OAuth session and optional TOTP two-factor factor (AAL2), track and revoke active browser sessions, scope database Row Level Security, enforce optimistic revision conflict protection, and send transactional security notifications.',
      ],
    },
    {
      id: 'retention-deletion',
      number: '11',
      title: 'Data Retention, Vault Reset & Permanent Account Deletion',
      paragraphs: [
        'Encrypted vault records and key metadata persist until you permanently delete individual entries, reset your encrypted vault, or trigger Permanent Account Deletion in Settings. Permanent Account Deletion verifies your identity via 6-digit email OTP and explicit confirmation phrase before deleting your cloud vault records, preferences, device sessions, security logs, and Supabase authentication account. Local encrypted .lok-backup.json exports or printed Recovery Kits saved offline remain under your control.',
      ],
    },
    {
      id: 'privacy-rights',
      number: '12',
      title: 'User Privacy Rights',
      paragraphs: [
        'Depending on your jurisdiction (including India DPDP Act, GDPR, CCPA/CPRA, or UK GDPR), you may have rights to access, export, correct, or delete operational account data, or object to specific processing. You can export backups and delete vault records directly inside Settings, or contact lokvaultsafe@gmail.com.',
      ],
    },
    {
      id: 'subprocessors',
      number: '13',
      title: 'Third-Party Service Providers & International Processing',
      paragraphs: [
        'Core subprocessors are Supabase (database and OAuth session brokering), Vercel (application hosting and serverless functions), Google (Google OAuth and Gmail SMTP relay), and GitHub (GitHub OAuth). Data may be processed in cloud regions operated by these infrastructure providers.',
      ],
    },
    {
      id: 'security-limits',
      number: '14',
      title: 'Security Measures & Limitations',
      paragraphs: [
        'While LOK combines client-side cryptography, HTTP security headers (HSTS, CSP, frame-ancestors none), and Supabase RLS, no networked software can guarantee invulnerability against compromised user devices, malicious browser extensions, or zero-day defects. LOK has not completed an independent third-party security audit or formal compliance certification.',
      ],
    },
    {
      id: 'privacy-contact',
      number: '15',
      title: 'Privacy Contact Information',
      paragraphs: [
        'Direct privacy inquiries, data deletion requests, and questions to lokvaultsafe@gmail.com.',
      ],
    },
  ],
  legalReviewNote:
    'Legal review note: Specific statutory controller/DPO contact filings, regional data residency disclosures, and jurisdiction-mandated notices (such as EU/UK representative designations if applicable) require review by qualified legal counsel before formal publication.',
};

export const DISCLAIMER_DOCUMENT: LegalDocumentSpec = {
  kicker: 'DISCLAIMER',
  title: 'Honest boundaries on software & cryptography.',
  subtitle:
    'Read these practical limitations before relying on LOK for mission-critical credentials and recovery secrets.',
  effectiveDate: LEGAL_EFFECTIVE_DATE,
  lastUpdated: LEGAL_UPDATED_DATE,
  sections: [
    {
      id: 'tool-scope',
      number: '01',
      title: 'Credential Management Tool',
      paragraphs: [
        'LOK is a personal password and secret management utility. It assists you in generating, organizing, and encrypting sensitive text locally inside your browser; it does not act as a legal custodian, financial advisor, or guaranteed disaster-recovery vault.',
      ],
    },
    {
      id: 'no-absolute-security',
      number: '02',
      title: 'No Absolute Security Guarantee',
      paragraphs: [
        'No software, cryptographic algorithm, browser sandbox, or cloud platform can guarantee absolute immunity against malware on your device, keyloggers, compromised browser extensions, phishing against your OAuth account, or undiscovered implementation bugs. LOK has not undergone a third-party certification audit.',
      ],
    },
    {
      id: 'backups-warning',
      number: '03',
      title: 'Importance of Encrypted Backups',
      paragraphs: [
        'You should regularly export encrypted backups (.lok-backup.json) from Settings and store copies across trusted offline media. Cloud sync does not replace personal offline backups.',
      ],
    },
    {
      id: 'passphrase-protection',
      number: '04',
      title: 'Safeguarding Account, Passphrase & Recovery Keys',
      paragraphs: [
        'You must protect your Google/GitHub login credentials, your vault passphrase, and any recovery keys or exported backups. Never disclose passphrases or OTPs in emails or support threads—LOK support will never ask for them.',
      ],
    },
    {
      id: 'permanent-loss',
      number: '05',
      title: 'Permanent Access Loss on Forgotten Credentials',
      paragraphs: [
        'Because key derivation and AES-256-GCM sealing happen strictly client-side with zero escrowed secrets, email verification codes (OTPs) alone cannot recover your vault. Losing your vault passphrase, your Personal Recovery Key, and any exported .lok-backup.json backup passphrase permanently prevents decryption of stored records.',
      ],
    },
    {
      id: 'third-party-outages',
      number: '06',
      title: 'Third-Party Outages & Service Interruptions',
      paragraphs: [
        'Availability of cloud sync, authentication, and email alerts depends on Google, GitHub, Supabase, and Vercel infrastructure. Outages or policy changes at those third-party services may temporarily limit vault sign-in or cloud synchronization.',
      ],
    },
    {
      id: 'trademarks-non-affiliation',
      number: '07',
      title: 'No Affiliation with Stored Third-Party Brands',
      paragraphs: [
        'LOK is an independent software project and is not affiliated with, endorsed by, sponsored by, or partnered with the banks, payment platforms, developer services, telecom providers, or government portals whose names or logos appear inside your vault entries.',
      ],
    },
    {
      id: 'legal-boundaries',
      number: '08',
      title: 'Scope of Liability Limitations',
      paragraphs: [
        'Liability disclaimers and exclusions apply strictly to the extent permitted by applicable law and do not restrict mandatory statutory consumer protections that cannot lawfully be waived.',
      ],
    },
  ],
  legalReviewNote:
    'Legal review note: Statutory liability caps and consumer-law carve-outs vary by country and state; review local mandatory consumer warranty statutes before commercial operation.',
};

export const ACCEPTABLE_USE_DOCUMENT: LegalDocumentSpec = {
  kicker: 'ACCEPTABLE USE POLICY',
  title: 'Responsible boundaries for LOK infrastructure.',
  subtitle:
    'Rules governing lawful, safe, and respectful use of the LOK web application, Supabase backend, and email dispatch endpoints.',
  effectiveDate: LEGAL_EFFECTIVE_DATE,
  lastUpdated: LEGAL_UPDATED_DATE,
  sections: [
    {
      id: 'illegal-activity',
      number: '01',
      title: 'No Illegal Activity',
      paragraphs: [
        'You may not use LOK to facilitate unlawful acts, violate export controls, coordinate cybercrime, or store records prohibited under applicable laws.',
      ],
    },
    {
      id: 'unauthorized-access',
      number: '02',
      title: 'No Unauthorized Account Access',
      paragraphs: [
        'You must only connect Google or GitHub accounts you own or are expressly authorized to operate, and never attempt to hijack another person’s OAuth session or vault data.',
      ],
    },
    {
      id: 'stolen-credentials',
      number: '03',
      title: 'No Stolen or Compromised Credentials',
      paragraphs: [
        'Storing, trafficking, or organizing breached, phished, credential-stuffed, or unlawfully acquired third-party account credentials inside LOK is strictly prohibited.',
      ],
    },
    {
      id: 'fraud-impersonation',
      number: '04',
      title: 'No Fraud or Impersonation',
      paragraphs: [
        'Do not impersonate LOK maintainers, spoof transactional emails from lokvaultsafe@gmail.com, or misuse third-party brand logos inside deceptive workflows.',
      ],
    },
    {
      id: 'malware',
      number: '05',
      title: 'No Malware or Malicious Payloads',
      paragraphs: [
        'You must not upload malicious code, script-bearing SVG payloads, command-and-control secrets, or exploit kits into credential fields, notes, or custom logo uploads.',
      ],
    },
    {
      id: 'platform-abuse',
      number: '06',
      title: 'No Platform or Infrastructure Abuse',
      paragraphs: [
        'Automated scraping, denial-of-service traffic, abusive bulk sync loops, or mass triggering of /api/send-email SMTP endpoints are strictly forbidden.',
      ],
    },
    {
      id: 'unauthorized-testing',
      number: '07',
      title: 'No Unauthorized Security Testing',
      paragraphs: [
        'Do not run automated vulnerability scanners, brute-force attacks, or stress tests against LOK production endpoints, Supabase instances, or Gmail SMTP relays without explicit written authorization from lokvaultsafe@gmail.com.',
      ],
    },
    {
      id: 'bypassing-authz',
      number: '08',
      title: 'No Bypassing Authorization or RLS Controls',
      paragraphs: [
        'Attempting to circumvent authentication gates, PKCE verification, Content Security Policy rules, or PostgreSQL Row Level Security user isolation constitutes a severe violation and may result in immediate account termination.',
      ],
    },
    {
      id: 'enforcement-reporting',
      number: '09',
      title: 'Reporting Violations & Good-Faith Security Reports',
      paragraphs: [
        'If you witness abuse or discover a vulnerability through ordinary non-destructive inspection, email lokvaultsafe@gmail.com privately without accessing or exfiltrating another user’s data.',
      ],
    },
  ],
  legalReviewNote:
    'Legal review note: Sanctions, notice-and-takedown escalation timelines, and law-enforcement disclosure standards should be aligned with local counsel requirements.',
};
