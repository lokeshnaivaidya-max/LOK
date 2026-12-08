import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function readEnv(key: string): string {
  const env = (import.meta.env ?? {}) as Record<string, string | undefined>;
  return (env[key] ?? '').trim();
}

export function getSupabaseUrl(): string {
  return readEnv('NEXT_PUBLIC_SUPABASE_URL') || readEnv('VITE_SUPABASE_URL');
}

export function getSupabasePublishableKey(): string {
  return (
    readEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') ||
    readEnv('VITE_SUPABASE_PUBLISHABLE_KEY')
  );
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
  if (!getSupabasePublishableKey()) missing.push('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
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

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (cachedClient) return cachedClient;
  cachedClient = createClient(getSupabaseUrl(), getSupabasePublishableKey(), {
    auth: {
      flowType: 'pkce',
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  });
  return cachedClient;
}
