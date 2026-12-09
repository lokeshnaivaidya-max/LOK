import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  getMissingSupabaseVars,
  getSiteUrl,
  getSupabasePublishableKey,
  getSupabaseUrl,
  hasStoredSupabaseSession,
  isSupabaseConfigured,
} from './config';

export {
  getMissingSupabaseVars,
  getSiteUrl,
  getSupabasePublishableKey,
  getSupabaseUrl,
  hasStoredSupabaseSession,
  isSupabaseConfigured,
};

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
