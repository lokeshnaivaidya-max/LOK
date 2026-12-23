type PublicEnvKey =
  | 'NEXT_PUBLIC_SUPABASE_URL'
  | 'NEXT_PUBLIC_SITE_URL'
  | 'VITE_SUPABASE_URL'
  | 'VITE_SITE_URL';

function readEnv(key: PublicEnvKey): string {
  switch (key) {
    case 'NEXT_PUBLIC_SUPABASE_URL':
      return (import.meta.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim();
    case 'NEXT_PUBLIC_SITE_URL':
      return (import.meta.env.NEXT_PUBLIC_SITE_URL ?? '').trim();
    case 'VITE_SUPABASE_URL':
      return (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
    case 'VITE_SITE_URL':
      return (import.meta.env.VITE_SITE_URL ?? '').trim();
  }
}

export function getSupabaseUrl(): string {
  return readEnv('NEXT_PUBLIC_SUPABASE_URL') || readEnv('VITE_SUPABASE_URL');
}

export function getSiteUrl(): string {
  const configured = readEnv('NEXT_PUBLIC_SITE_URL') || readEnv('VITE_SITE_URL');
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'http://localhost:3000';
}

export function getMissingSupabaseVars(): string[] {
  const missing: string[] = [];
  if (!getSupabaseUrl()) missing.push('NEXT_PUBLIC_SUPABASE_URL');
  return missing;
}

export function isSupabaseConfigured(): boolean {
  const url = getSupabaseUrl();
  if (!url) return false;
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
    const project = new URL(getSupabaseUrl()).hostname.split('.')[0];
    const stored = window.localStorage.getItem(`sb-${project}-auth-token`);
    if (!stored) return false;
    const value = JSON.parse(stored);
    // A local hint for the CTA only. The Supabase SDK still verifies/refreshes
    // the actual session before opening any private page.
    return Boolean(typeof value?.access_token === 'string' && value.access_token &&
      typeof value?.refresh_token === 'string' && value.refresh_token && value?.user?.id);

  } catch {
    // Ignore storage access errors
  }
  return false;
}
