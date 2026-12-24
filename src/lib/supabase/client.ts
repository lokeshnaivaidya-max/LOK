import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  getMissingSupabaseVars,
  getSiteUrl,
  getSupabaseUrl,
  hasStoredSupabaseSession,
  isSupabaseConfigured,
} from './config';

export {
  getMissingSupabaseVars,
  getSiteUrl,
  getSupabaseUrl,
  hasStoredSupabaseSession,
  isSupabaseConfigured,
};

// Keep the project URL for OAuth redirects and the existing session storage name.
// No Supabase project key or SDK-generated apikey header is sent by the browser.
const gatewayFetch: typeof fetch = async (input, init) => {
  const request = new Request(input, init);
  const target = new URL(request.url);
  if (target.origin !== new URL(getSupabaseUrl()).origin) throw new Error('Unexpected service');
  const headers = new Headers({ 'Content-Type': 'application/json' });
  const authorization = request.headers.get('authorization');
  if (authorization && authorization !== 'Bearer same-origin') headers.set('Authorization', authorization);
  return fetch('/api/client-data', {
    method: 'POST',
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    signal: request.signal,
    headers,
    body: JSON.stringify({
      method: request.method,
      path: target.pathname,
      search: target.search,
      accept: request.headers.get('accept'),
      prefer: request.headers.get('prefer'),
      body: request.body ? await request.json() : undefined,
    }),
  });
};

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (cachedClient) return cachedClient;
  cachedClient = createClient(getSupabaseUrl(), 'same-origin', {
    global: { fetch: gatewayFetch },
    auth: {
      flowType: 'pkce',
      autoRefreshToken: true,
      persistSession: true,
      // The callback page is the sole owner of the one-time PKCE exchange.
      detectSessionInUrl: false,
    },
  });
  return cachedClient;
}
