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
export const LEGAL_UPDATED_DATE = 'December 10, 2026';
export const PRIVACY_UPDATED_DATE = 'December 25, 2026';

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
        'LOK is a personal encrypted credential manager for organizing logins, developer keys, Wi-Fi passwords, payment card summaries (excluding security codes), secure notes, and custom collections. Your saved information is encrypted inside your browser on your device before encrypted records are synced to cloud storage.',
      ],
    },
    {
      id: 'eligibility',
      number: '03',
      title: 'Account Eligibility',
      paragraphs: [
        'You must be legally capable of entering into a binding agreement in your jurisdiction to operate an account. Account access requires signing in through a valid Google or GitHub account controlled by you.',
      ],
    },
    {
      id: 'account-security',
      number: '04',
      title: 'Account Security Responsibilities',
      paragraphs: [
        'You are responsible for safeguarding access to your linked Google or GitHub account, maintaining two-factor authentication on your sign-in account, securing devices where your vault is unlocked, and locking your vault when stepping away from shared hardware.',
      ],
    },
    {
      id: 'acceptable-use-ref',
      number: '05',
      title: 'Acceptable and Prohibited Usage',
      paragraphs: [
        'You agree to use LOK strictly for lawful personal credential management and to comply with our Acceptable Use Policy. You must not store stolen credentials, automate abuse, probe infrastructure without permission, or attempt to access another user’s vault data.',
      ],
    },
    {
      id: 'user-ownership',
      number: '06',
      title: 'User Ownership of Stored Credentials',
      paragraphs: [
        'You retain complete ownership and control of all credentials, notes, custom logos, and collections you store in LOK. LOK claims no ownership rights over your encrypted vault contents and cannot inspect or monetize your saved items because decryption happens exclusively on your device.',
      ],
    },
    {
      id: 'passphrase-responsibility',
      number: '07',
      title: 'Vault Passphrase & Recovery Key Responsibility',
      paragraphs: [
        'Your vault passphrase and Personal Recovery Key never leave your device in readable form and are never stored by LOK or its cloud database. Your personal passphrase unlocks your vault on your device, and your optional Personal Recovery Key lets you restore access if you forget it. If you enroll compatible device passkey recovery, an encrypted recovery-key copy is stored only in that browser; losing the enrolled passkey or clearing browser storage can remove access. Keep a separate offline backup if possible. You are responsible for retaining access to your recovery method.',
      ],
    },
    {
      id: 'encrypted-backups',
      number: '08',
      title: 'Encrypted Backups',
      paragraphs: [
        'You may export encrypted backup files from Settings using a backup passphrase. Keeping offline backups is strongly advised before changing passphrases, clearing browser data, or deleting accounts.',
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
        'LOK relies on Google and GitHub for sign-in, Supabase for encrypted cloud storage and account sessions, Vercel for hosting and email notifications, and Gmail for security emails. Your use of third-party providers remains subject to their respective terms.',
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
        'Features, supported browsers, security protections, and user interface flows may evolve over time to improve reliability and protection. Updates affecting encrypted backups or vault formats will preserve backwards-compatible decryption where feasible.',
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
        'Because your saved items, passphrases, and Personal Recovery Keys are never sent to or stored unencrypted on LOK servers, email verification codes alone cannot unlock your vault. If you lose your vault passphrase and all recovery methods, stored items cannot be restored by support or administrative access. A previously exported encrypted backup and its separate backup passphrase may restore the contents of that backup.',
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
  title: 'Clear separation between your private vault and account details.',
  subtitle:
    'LOK protects your privacy by encrypting your vault on your device while openly explaining the basic account information needed to run your vault.',
  effectiveDate: LEGAL_EFFECTIVE_DATE,
  lastUpdated: PRIVACY_UPDATED_DATE,
  sections: [
    {
      id: 'oauth-auth',
      number: '01',
      title: 'Google and GitHub Sign-In',
      paragraphs: [
        'LOK signs you in exclusively through your Google or GitHub account. Separate username-and-password sign-up is not used.',
      ],
    },
    {
      id: 'oauth-data',
      number: '02',
      title: 'Information Received When You Sign In',
      paragraphs: [
        'When you sign in, Google or GitHub provides an account identifier, email address, display name (if configured), and provider name. This links your encrypted vault records strictly to your signed-in account.',
      ],
    },
    {
      id: 'supabase-usage',
      number: '03',
      title: 'Cloud Database Storage',
      paragraphs: [
        'LOK uses Supabase to store your encrypted vault entries, custom collections, locked key metadata, display preferences, and basic account security activity.',
        'Database access rules restrict every read and write solely to your signed-in account.',
      ],
    },
    {
      id: 'vercel-hosting',
      number: '04',
      title: 'Website Hosting',
      paragraphs: [
        'The web application, security headers, and account notification emails are hosted on Vercel. Standard web request logs (such as IP address, timestamp, and browser type) may be processed temporarily by hosting infrastructure.',
      ],
    },
    {
      id: 'client-encryption',
      number: '05',
      title: 'On-Device Vault Protection',
      paragraphs: [
        'Your passwords, card summaries, notes, password history, and collections are encrypted inside your browser on your device using a vault key protected by your personal passphrase—and optionally by your Personal Recovery Key—before anything is uploaded to cloud storage.',
      ],
    },
    {
      id: 'ciphertext-vs-metadata',
      number: '06',
      title: 'What Is Encrypted vs. What Account Metadata Is Stored',
      paragraphs: [
        'LOK does not claim to store zero data. Explicitly: your saved account titles, service icons, usernames, passwords, password history entries, website addresses, notes, and custom logos are encrypted on your device so neither LOK nor our hosting providers can read them.',
        'To keep sync and account security working, LOK stores basic operational metadata—specifically your account ID, sign-in email and display name, two-factor setup status, active browser session summaries (browser name, device type, and activity times), security activity log entries, record timestamps, and display preferences.',
      ],
    },
    {
      id: 'browser-storage',
      number: '07',
      title: 'Browser Storage & Active Sessions',
      paragraphs: [
        'Your browser stores your active sign-in session, light or dark appearance preference, and privacy consent choices. Your unlocked vault remains strictly in active browser memory and locks automatically when you lock your vault, sign out, or become inactive.',
      ],
    },
    {
      id: 'public-page-analytics',
      number: '08',
      title: 'Analytics and Tracking',
      paragraphs: [
        'LOK does not load third-party analytics or marketing scripts on the vault website, including public informational pages.',
        'If you explicitly opt in, LOK may send public informational page counts to Google Analytics via our server. No sign-in, account, vault or password generator page is measured. We send only an allowlisted page path and title, plus a pseudonymous identifier that lasts for one public document. We do not forward your browser IP address, referrer, search parameters, or account information. Google receives and processes these limited events under its own privacy policy (https://policies.google.com/privacy). You can withdraw consent in Cookie Preferences at any time. Legacy analytics cookies are cleared without removing essential authentication or preference storage.',
      ],
    },
    {
      id: 'brand-recognition-privacy',
      number: '09',
      title: 'Service Icons & Private Exposed Password Checks',
      paragraphs: [
        'Service icon matching and file imports (Chrome, Edge, Firefox, Bitwarden, 1Password) run directly inside your browser. LOK never sends your saved account titles, websites, or imported files to external servers. Optional exposed-password scans check for known breaches without ever transmitting your actual passwords.',
      ],
    },
    {
      id: 'email-smtp',
      number: '10',
      title: 'Security Emails & Verification Codes',
      paragraphs: [
        'A random browser identifier is stored locally to avoid sending repeated new-device notices for the same browser profile. Its account-scoped hash is only used to deduplicate alerts; it never grants access or bypasses account verification. Transactional emails (welcome notices, 6-digit verification codes for recovery or account deletion, security alerts, and new-device notices) are sent from lokvaultsafe@gmail.com. Verification codes expire quickly and are limited by rate and attempt safeguards. Emails never contain vault passphrases, Personal Recovery Keys, or saved vault entries.',
      ],
    },
    {
      id: 'processing-purposes',
      number: '11',
      title: 'Why We Process Operational Information',
      paragraphs: [
        'Operational metadata is processed solely to confirm your Google or GitHub sign-in, enforce optional two-factor authentication, display and sign out active browser sessions, prevent conflicting updates across devices, and send security notices.',
      ],
    },
    {
      id: 'retention-deletion',
      number: '12',
      title: 'Data Retention, Vault Reset & Permanent Account Deletion',
      paragraphs: [
        'Encrypted vault records persist until you delete entries, reset your encrypted vault, or run Permanent Account Deletion in Settings. Permanent Account Deletion verifies your identity with a 6-digit email code and confirmation phrase before permanently erasing your cloud vault records, preferences, device sessions, security logs, and account record. Any encrypted backup files or printed Recovery Kits saved offline remain under your control.',
      ],
    },
    {
      id: 'privacy-rights',
      number: '13',
      title: 'User Privacy Rights',
      paragraphs: [
        'Depending on your jurisdiction (including India DPDP Act, GDPR, CCPA/CPRA, or UK GDPR), you may have rights to access, export, correct, or delete operational account data, or object to specific processing. You can export backups and delete vault records directly inside Settings, or contact lokvaultsafe@gmail.com.',
      ],
    },
    {
      id: 'subprocessors',
      number: '14',
      title: 'Third-Party Service Providers & International Processing',
      paragraphs: [
        'Core service providers are Supabase (encrypted cloud storage and sign-in sessions), Vercel (website hosting and server functions), Google (Google sign-in and email delivery), and GitHub (GitHub sign-in). Data may be processed in cloud regions operated by these providers.',
      ],
    },
    {
      id: 'security-limits',
      number: '15',
      title: 'Security Measures & Limitations',
      paragraphs: [
        'While LOK combines on-device encryption, strict browser security protections, and account access isolation, no software can guarantee immunity against infected devices, malicious browser extensions, or undiscovered bugs. LOK has not completed an independent third-party security audit or formal compliance certification.',
      ],
    },
    {
      id: 'privacy-contact',
      number: '16',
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
  title: 'Honest boundaries on software & privacy.',
  subtitle:
    'Read these practical limitations before relying on LOK for important logins and recovery details.',
  effectiveDate: LEGAL_EFFECTIVE_DATE,
  lastUpdated: LEGAL_UPDATED_DATE,
  sections: [
    {
      id: 'tool-scope',
      number: '01',
      title: 'Credential Management Tool',
      paragraphs: [
        'LOK is a personal password and secret management utility. It assists you in generating, organizing, and protecting sensitive information inside your browser; it does not act as a legal custodian, financial advisor, or guaranteed disaster-recovery vault.',
      ],
    },
    {
      id: 'no-absolute-security',
      number: '02',
      title: 'No Absolute Security Guarantee',
      paragraphs: [
        'No software, encryption method, browser sandbox, or cloud platform can guarantee absolute immunity against malware on your device, keyloggers, compromised browser extensions, phishing against your linked Google or GitHub account, or undiscovered bugs. LOK has not undergone a third-party certification audit.',
      ],
    },
    {
      id: 'backups-warning',
      number: '03',
      title: 'Importance of Encrypted Backups',
      paragraphs: [
        'You should regularly export encrypted backup files from Settings and store copies safely offline. Cloud sync does not replace personal offline backups.',
      ],
    },
    {
      id: 'passphrase-protection',
      number: '04',
      title: 'Safeguarding Account, Passphrase & Recovery Keys',
      paragraphs: [
        'You must protect your Google or GitHub login, your vault passphrase, and any recovery keys or exported backups. Never disclose passphrases or verification codes in emails or support threads—LOK support will never ask for them.',
      ],
    },
    {
      id: 'permanent-loss',
      number: '05',
      title: 'Permanent Access Loss on Forgotten Credentials',
      paragraphs: [
        'Because vault protection happens strictly on your device with no server-side copy of your passphrase, email verification codes alone cannot unlock your vault. Losing your vault passphrase and all recovery methods permanently prevents unlocking the original records. An independently encrypted backup and its separate backup passphrase may restore the contents present at export.',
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
  title: 'Responsible boundaries for using LOK.',
  subtitle:
    'Rules governing lawful, safe, and respectful use of the LOK web application, cloud storage, and notification services.',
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
        'You must only connect Google or GitHub accounts you own or are expressly authorized to operate, and never attempt to hijack another person’s account session or vault data.',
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
        'Do not impersonate LOK maintainers, spoof emails from lokvaultsafe@gmail.com, or misuse third-party brand logos inside deceptive workflows.',
      ],
    },
    {
      id: 'malware',
      number: '05',
      title: 'No Malware or Malicious Payloads',
      paragraphs: [
        'You must not upload malicious code, script-bearing payloads, command-and-control secrets, or exploit kits into credential fields, notes, or custom logo uploads.',
      ],
    },
    {
      id: 'platform-abuse',
      number: '06',
      title: 'No Platform or Infrastructure Abuse',
      paragraphs: [
        'Automated scraping, denial-of-service traffic, abusive bulk sync loops, or mass triggering of email notification services are strictly forbidden.',
      ],
    },
    {
      id: 'unauthorized-testing',
      number: '07',
      title: 'No Unauthorized Security Testing',
      paragraphs: [
        'Do not run automated vulnerability scanners, brute-force attacks, or stress tests against LOK production servers or email relays without explicit written authorization from lokvaultsafe@gmail.com.',
      ],
    },
    {
      id: 'bypassing-authz',
      number: '08',
      title: 'No Bypassing Account Protections',
      paragraphs: [
        'Attempting to circumvent sign-in verification, browser security policies, or database account isolation constitutes a severe violation and may result in immediate account termination.',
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

export const COPYRIGHT_NOTICE_SHORT = '© 2026 LOK. All rights reserved.';

export const COPYRIGHT_STATEMENT =
  'The original source code, branding, illustrations, visual assets, written content and creative design elements owned by LOK are protected under applicable intellectual property laws. Unauthorized reproduction, redistribution, modification or commercial use is prohibited except where permitted by applicable law or relevant licenses.';

export const COPYRIGHT_DOCUMENT: LegalDocumentSpec = {
  kicker: 'COPYRIGHT & INTELLECTUAL PROPERTY',
  title: 'Respecting original work and third-party rights.',
  subtitle:
    'Copyright notice, source-code usage limits, third-party acknowledgments, and manual infringement reporting for LOK (Lock. Organize. Keep.).',
  effectiveDate: LEGAL_EFFECTIVE_DATE,
  lastUpdated: LEGAL_UPDATED_DATE,
  sections: [
    {
      id: 'copyright-ownership',
      number: '01',
      title: 'Copyright Ownership',
      paragraphs: [
        COPYRIGHT_NOTICE_SHORT,
        COPYRIGHT_STATEMENT,
        'The LOK project and repository maintainer (lokeshnaivaidya-max) hold all rights, title, and interest in the original software implementation, interface structure, written documentation, and original artwork authored for LOK, except for third-party dependencies and external marks governed by their own licenses.',
      ],
    },
    {
      id: 'original-brand-assets',
      number: '02',
      title: 'Original Brand Assets',
      paragraphs: [
        'Original brand marks, the LOK wordmark styling, custom editorial illustrations, sketchbook diagrams, layout compositions, and promotional graphics authored specifically for LOK may not be copied, altered, or presented as your own service without prior written permission from the copyright owner.',
        'LOK makes no claim of official trademark registration or government copyright registration where no formal registration has been granted.',
      ],
    },
    {
      id: 'website-content-ownership',
      number: '03',
      title: 'Website Content Ownership',
      paragraphs: [
        'Original product copy, Help Center explanations, security guides, legal documentation, and static pages hosted at lok-snowy.vercel.app are protected copyright works owned by LOK. Brief quotations with clear attribution or uses permitted by applicable fair use / fair dealing rules remain allowed.',
      ],
    },
    {
      id: 'source-code-restrictions',
      number: '04',
      title: 'Source-Code Usage Restrictions',
      paragraphs: [
        'Unless explicitly granted under an applicable license agreement or written permission from lokvaultsafe@gmail.com, LOK original source code is proprietary with all rights reserved. Public repository visibility alone does not grant permission to rebrand, fork for commercial resale, or redistribute proprietary LOK files.',
      ],
    },
    {
      id: 'unauthorized-reproduction',
      number: '05',
      title: 'Unauthorized Reproduction',
      paragraphs: [
        'Reproducing LOK pages, visual assets, original illustrations, or interface templates to launch lookalike websites or mirror portals without written authorization is prohibited.',
      ],
    },
    {
      id: 'unauthorized-redistribution',
      number: '06',
      title: 'Unauthorized Redistribution',
      paragraphs: [
        'Packaging, republishing, selling, or distributing LOK original codebases, bundled visual designs, or modified builds as competing products or paid templates without written consent is strictly prohibited.',
      ],
    },
    {
      id: 'brand-impersonation',
      number: '07',
      title: 'Brand Impersonation',
      paragraphs: [
        'You may not use the LOK name, official email address formatting, logo, or lookalike domain names to mislead users into believing an external site, mobile application, browser extension, or support message is operated or endorsed by LOK.',
      ],
    },
    {
      id: 'third-party-acknowledgment',
      number: '08',
      title: 'Third-Party Asset Acknowledgment',
      paragraphs: [
        'LOK claims zero ownership over third-party company names, service logos, fonts, icons, or open-source software libraries used by or displayed inside the application.',
        'All third-party trademarks, service marks, and logos shown for credential identification belong strictly to their respective owners and imply no sponsorship, affiliation, or endorsement. Bundled open-source packages remain governed by their original notices and licenses (documented in THIRD_PARTY_NOTICES).',
      ],
    },
    {
      id: 'license-exceptions',
      number: '09',
      title: 'Applicable License Exceptions',
      paragraphs: [
        'Where open-source packages, typefaces, or icon sets are incorporated into LOK under permissive or copyleft licenses (such as MIT, Apache-2.0, ISC, or SIL Open Font License), your rights with respect to those independent third-party components are governed directly by their respective license terms.',
        'Nothing on this page restricts statutory exceptions available under applicable copyright law, including private study, quotation, interoperability rights, or security research conducted responsibly.',
      ],
    },
    {
      id: 'infringement-reporting',
      number: '10',
      title: 'Copyright Infringement Reporting',
      paragraphs: [
        'The copyright owner or an authorized representative may submit a report covering unauthorized website copies, copied original illustrations, unauthorized source-code redistribution, brand impersonation, or unauthorized use of LOK-owned assets using the reporting helper on this page or on /contact.',
        'Include specific supporting URLs, clear identification of the original LOK asset or page, ownership or authorization details, and factual evidence. LOK reviews reports manually and does not issue automated infringement claims or legal notices.',
      ],
    },
    {
      id: 'copyright-contact',
      number: '11',
      title: 'Contact Information',
      paragraphs: [
        'Send copyright inquiries, licensing requests, third-party attribution notices, or verified infringement reports directly to lokvaultsafe@gmail.com.',
      ],
    },
  ],
  legalReviewNote:
    'Legal review note: Proposed proprietary all-rights-reserved licensing and jurisdiction-specific statutory takedown agents or designated DMCA/copyright agent registrations should be confirmed with qualified intellectual property counsel.',
};

