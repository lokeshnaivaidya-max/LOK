export type CookieCategoryKey = 'necessary' | 'functional' | 'analytics' | 'marketing';

export interface CookieConsentState {
  version: number;
  decided: boolean;
  updatedAt: string;
  categories: {
    necessary: true;
    functional: boolean;
    analytics: false;
    marketing: false;
  };
}

export const COOKIE_CONSENT_STORAGE_KEY = 'lok-cookie-consent-v1';
export const OPTIONAL_DEMO_PREF_KEY = 'lok-optional-ui-pref';

export function createDefaultConsentState(): CookieConsentState {
  return {
    version: 1,
    decided: false,
    updatedAt: '',
    categories: {
      necessary: true,
      functional: false,
      analytics: false,
      marketing: false,
    },
  };
}

export function readCookieConsent(): CookieConsentState {
  if (typeof window === 'undefined') return createDefaultConsentState();
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (!raw) return createDefaultConsentState();
    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    return {
      version: 1,
      decided: Boolean(parsed.decided),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      categories: {
        necessary: true,
        functional: Boolean(parsed.categories?.functional),
        // LOK runs zero third-party analytics or marketing scripts.
        analytics: false,
        marketing: false,
      },
    };
  } catch {
    return createDefaultConsentState();
  }
}

export function saveCookieConsent(functional: boolean): CookieConsentState {
  const next: CookieConsentState = {
    version: 1,
    decided: true,
    updatedAt: new Date().toISOString(),
    categories: {
      necessary: true,
      functional,
      analytics: false,
      marketing: false,
    },
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(next));
      // Only remove optional UI convenience preference when rejected;
      // never touch Supabase Auth (`sb-*`), PKCE verifiers, or theme preferences.
      if (!functional) {
        window.localStorage.removeItem(OPTIONAL_DEMO_PREF_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  return next;
}
