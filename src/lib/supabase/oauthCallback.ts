import type { Session, SupabaseClient } from '@supabase/supabase-js';

type OAuthAuth = Pick<SupabaseClient['auth'], 'exchangeCodeForSession' | 'getSession'>;

const SAME_BROWSER_MESSAGE =
  'Your sign-in could not be linked to this browser. Open L.O.K. directly in Chrome, Safari, or another full browser, then start sign-in again in the same tab. Make sure site storage is enabled.';

function callbackParameters(url: URL) {
  const hash = new URLSearchParams(url.hash.slice(1));
  const query = url.searchParams;
  return { query, hash };
}

export function isOAuthCallbackLocation(pathname: string, search: string, hash: string): boolean {
  if (pathname === '/auth/callback') return true;
  if (pathname !== '/' && pathname !== '/auth') return false;
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.replace(/^#/, ''));
  return ['code', 'error', 'error_code', 'error_description', 'access_token', 'refresh_token']
    .some((key) => query.has(key) || fragment.has(key));
}

// Check the same first-party storage that the Supabase PKCE verifier needs.
// Never clear existing session storage or send verifier/token values elsewhere.
export function canPersistOAuth(storage: Pick<Storage, 'setItem' | 'getItem' | 'removeItem'>): boolean {
  const key = 'lok-oauth-storage-check';
  try {
    storage.setItem(key, '1');
    return storage.getItem(key) === '1';
  } catch {
    return false;
  } finally {
    try { storage.removeItem(key); } catch { /* storage may be blocked */ }
  }
}

function exchangeErrorMessage(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  if (code === 'pkce_code_verifier_not_found' || code === 'bad_code_verifier' || code === 'flow_state_not_found' || code === 'flow_state_expired') {
    return SAME_BROWSER_MESSAGE;
  }
  return 'Your sign-in could not be verified. Start sign-in again from L.O.K. in the same browser tab.';
}

/** The callback owns code redemption. Never substitute a previous session for a failed exchange. */
export async function completeOAuthCallback(auth: OAuthAuth, url: URL): Promise<Session> {
  const { query, hash } = callbackParameters(url);
  if (['error', 'error_code', 'error_description'].some((key) => query.has(key) || hash.has(key))) {
    throw new Error('The sign-in provider did not complete your request. Return to L.O.K. and try again.');
  }

  // L.O.K. uses PKCE only; don't accept tokens supplied in the URL.
  if (['access_token', 'refresh_token'].some((key) => query.has(key) || hash.has(key))) {
    throw new Error(SAME_BROWSER_MESSAGE);
  }

  const code = query.get('code');
  if (code) {
    // The SDK reads the verifier from this origin and validates it against the code.
    // Preserve the optional flow ID when the provider returns one.
    const flowId = query.get('sb_flow_id');
    const { data, error } = await auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
    if (error || !data.session) throw new Error(exchangeErrorMessage(error));
    return data.session;
  }

  // A clean callback URL can be revisited after a completed exchange (e.g. a reload).
  const { data, error } = await auth.getSession();
  if (error || !data.session) throw new Error(SAME_BROWSER_MESSAGE);
  return data.session;
}
