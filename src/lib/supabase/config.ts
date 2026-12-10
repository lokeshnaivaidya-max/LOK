type PublicEnvKey =
  | 'VITE_SUPABASE_URL'
  | 'VITE_SUPABASE_PUBLISHABLE_KEY'
  | 'VITE_SITE_URL';

function readEnv(key: PublicEnvKey): string {
  const value =
    key === 'VITE_SUPABASE_URL'
      ? import.meta.env.VITE_SUPABASE_URL
      : key === 'VITE_SUPABASE_PUBLISHABLE_KEY'
        ? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
        : import.meta.env.VITE_SITE_URL;
  return (value ?? '').trim();
}

export function getSupabaseUrl(): string {
  return readEnv('VITE_SUPABASE_URL') || readEnv('VITE_SUPABASE_URL');
}

export function getSupabasePublishableKey(): string {
  return (
    readEnv('VITE_SUPABASE_PUBLISHABLE_KEY') ||
    readEnv('VITE_SUPABASE_PUBLISHABLE_KEY')
  );
}

export function getSiteUrl(): string {
  const configured = readEnv('VITE_SITE_URL') || readEnv('VITE_SITE_URL');
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'http://localhost:3000';
}

export function getMissingSupabaseVars(): string[] {
  const missing: string[] = [];
  if (!getSupabaseUrl()) missing.push('VITE_SUPABASE_URL');
  if (!getSupabasePublishableKey()) missing.push('VITE_SUPABASE_PUBLISHABLE_KEY');
  return missing;
}

export function isSupabaseConfigured(): boolean {
  const url = getSupabaseUrl();
  const key = getSupabasePublishableKey();
  if (!url || !key) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function hasStoredSupabaseSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('sb-') && k.endsWith('-auth-token')) {
        return true;
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return false;
}
