import { retryAfterSeconds } from '../security/requestTiming';
import type { Session } from '@supabase/supabase-js';
import type { VaultConfigRecord } from '../../types/vault';
import type { ServerSecurityEmailEventKey } from '../email/templates';
import { getSupabaseClient } from './client';
import { logNonSensitiveSecurityEvent, mapVaultConfigRow, mapUserPreferencesRow } from './vaultSync';
import { getNotificationBrowserId, browserNotificationDedupKey } from '../security/browserNotification';

export type OtpPurpose =
  | 'vault_recovery'
  | 'recovery_key_manage'
  | 'mfa_manage'
  | 'account_delete'
  | 'vault_reset'
  | 'passphrase_rotate';

export interface DeviceMetadataSummary {
  deviceType: 'Desktop' | 'Mobile' | 'Tablet' | 'Browser';
  browserName: string;
  osName: string;
  summary: string;
}

export function parseDeviceMetadata(userAgent: string): DeviceMetadataSummary {
  const ua = userAgent || '';

  let osName = 'Unknown OS';
  if (/Windows NT/i.test(ua)) osName = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua) && !/iPhone|iPad/i.test(ua)) osName = 'macOS';
  else if (/iPhone|iPod/i.test(ua)) osName = 'iOS';
  else if (/iPad/i.test(ua)) osName = 'iPadOS';
  else if (/Android/i.test(ua)) osName = 'Android';
  else if (/CrOS/i.test(ua)) osName = 'ChromeOS';
  else if (/Linux/i.test(ua)) osName = 'Linux';

  let browserName = 'Web Browser';
  if (/Edg\//i.test(ua)) browserName = 'Microsoft Edge';
  else if (/OPR\/|Opera/i.test(ua)) browserName = 'Opera';
  else if (/Firefox\//i.test(ua)) browserName = 'Firefox';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browserName = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browserName = 'Safari';

  let deviceType: DeviceMetadataSummary['deviceType'] = 'Desktop';
  if (/iPad|Tablet/i.test(ua)) deviceType = 'Tablet';
  else if (/iPhone|Android.*Mobile|Mobile/i.test(ua)) deviceType = 'Mobile';
  else if (!ua) deviceType = 'Browser';

  return {
    deviceType,
    browserName,
    osName,
    summary: `${browserName} on ${osName} (${deviceType})`,
  };
}

function decodeJwtSessionId(accessToken: string): string | null {
  try {
    const parts = accessToken.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64);
    const claims = JSON.parse(json) as { session_id?: string };
    return claims.session_id || null;
  } catch {
    return null;
  }
}

export async function sha256HexClient(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function computeClientSessionKeyHash(session: Session): Promise<string> {
  const sid = decodeJwtSessionId(session.access_token);
  const anchor = sid ? `sid:${sid}` : `rt:${session.refresh_token || session.access_token}`;
  return sha256HexClient(`${session.user.id}:${anchor}`);
}

export async function fetchVaultBootstrap(session: Session, includeConfig: boolean) {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Unable to verify account security.');
  // Auth MFA verification and token refresh may have updated the current token.
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session || data.session.user.id !== session.user.id) throw new Error('Unable to restore session.');
  const current = data.session;
  const sessionKeyHash = await computeClientSessionKeyHash(current);
  const response = await fetch('/api/client-data', {
    method: 'POST', credentials: 'omit', cache: 'no-store', redirect: 'error',
    headers: { Authorization: 'Bearer ' + current.access_token, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(18000),
    body: JSON.stringify({ method: 'POST', path: '/lok/v1/bootstrap', search: '', body: {
      userId: current.user.id, sessionKeyHash, includeConfig,
    } }),
  });
  const result = await response.json();
  if (result?.code === 'session_revoked') throw new Error('SESSION_REVOKED');
  if (!response.ok || typeof result?.mfaRequired !== 'boolean' || !Array.isArray(result.factors)) {
    throw new Error('Unable to verify your session. Please retry.');
  }
  return {
    session: current,
    mfaRequired: result.mfaRequired as boolean,
    factors: result.factors as Array<{id: string; friendlyName?: string; createdAt: string}>,
    prepared: { sessionKeyHash, existing: result.existing ?? null },
    config: result.config ? mapVaultConfigRow(result.config) : null,
    preferences: mapUserPreferencesRow(result.preferences ?? null),
  };
}

export async function prepareSessionRegistration(session: Session) {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Unable to verify active session.');
  const sessionKeyHash = await computeClientSessionKeyHash(session);
  const [{ data: activeRpc, error: activeRpcErr }, { data: existing, error: lookupErr }] = await Promise.all([
    supabase.rpc('is_current_session_active'),
    supabase.from('user_sessions').select('id, revoked_at')
      .eq('user_id', session.user.id).eq('session_key_hash', sessionKeyHash).maybeSingle(),
  ]);
  if (activeRpc === false || existing?.revoked_at) throw new Error('SESSION_REVOKED');
  if (activeRpc !== true || activeRpcErr || lookupErr) throw new Error('Unable to verify active session.');
  return { sessionKeyHash, existing };
}

export async function registerOrTouchCurrentSession(
  session: Session, prepared?: Awaited<ReturnType<typeof prepareSessionRegistration>>
): Promise<{ sessionKeyHash: string; isNewSession: boolean; deviceSummary: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Unable to verify active session.');
  const device = parseDeviceMetadata(typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const { sessionKeyHash, existing } = prepared ?? await prepareSessionRegistration(session);

  if (existing?.id) {
    // The preceding RPC and row lookup verified the session. Heartbeat is telemetry;
    // RLS still checks revocation on every protected read or write.
    void supabase.from('user_sessions').update({
      last_active_at: new Date().toISOString(),
      device_type: device.deviceType,
      browser_name: device.browserName,
      os_name: device.osName,
      user_agent_summary: device.summary,
    }).eq('id', existing.id).then(() => {}, () => {});
    return { sessionKeyHash, isNewSession: false, deviceSummary: device.summary };
  }

  const { error } = await supabase.from('user_sessions').insert({
    user_id: session.user.id,
    session_key_hash: sessionKeyHash,
    device_type: device.deviceType,
    browser_name: device.browserName,
    os_name: device.osName,
    user_agent_summary: device.summary,
    last_active_at: new Date().toISOString(),
  });

  if (error) {
    const { data: recheck, error: recheckErr } = await supabase.rpc('is_current_session_active');
    if (recheck === false) throw new Error('SESSION_REVOKED');
    if (recheckErr || recheck !== true || error.code !== '23505') throw new Error('Unable to register active session.');
  } else {
    void logNonSensitiveSecurityEvent(session.user.id, 'new_device', {
      eventSummary: 'New browser session signed in.',
      deviceSummary: device.summary,
    }).catch(() => {});
  }

  return { sessionKeyHash, isNewSession: !error, deviceSummary: device.summary };
}

export async function isCurrentSessionRevoked(
  userId: string,
  sessionKeyHash: string
): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase || !sessionKeyHash) return false;
  try {
    const { data: rpcActive, error: rpcErr } = await supabase.rpc('is_current_session_active');
    if (!rpcErr && typeof rpcActive === 'boolean') {
      return !rpcActive;
    }

    const { data, error } = await supabase
      .from('user_sessions')
      .select('revoked_at')
      .eq('user_id', userId)
      .eq('session_key_hash', sessionKeyHash)
      .maybeSingle();
    if (error || !data) return false;
    return Boolean(data.revoked_at);
  } catch {
    return false;
  }
}

export class ApiRequestError extends Error {
  constructor(message: string, public readonly status: number, public readonly retryAfter?: number) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

async function postJsonApi(
  url: string,
  accessToken: string,
  payload: unknown,
  fallbackError: string
): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });

  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiRequestError(typeof body.error === 'string' ? body.error : fallbackError, res.status,
      res.status === 429 ? retryAfterSeconds(body.retryAfterSeconds) ?? retryAfterSeconds(res.headers.get('Retry-After')) : undefined);
  }
  return body;
}

const welcomeDispatchedUsers = new Set<string>();
const welcomeInFlightUsers = new Map<string, Promise<void>>();

const deviceNotificationsInFlight = new Set<string>();

export async function maybeDispatchBrowserNotification(session: Session, deviceSummary: string, sessionKeyHash: string) {
  // Serialize alert registration across tabs, when the browser supports Web Locks.
  const notify = () => sendBrowserNotification(session, deviceSummary, sessionKeyHash);
  if (typeof navigator !== 'undefined' && navigator.locks) {
    try { await navigator.locks.request('lok-browser-notification', notify); return; }
    catch { /* Unsupported storage/lock environment: use server deduplication. */ }
  }
  await notify();
}

async function sendBrowserNotification(session: Session, deviceSummary: string, sessionKeyHash: string) {
  // In private mode or with blocked storage, fall back to the distinct session.
  let dedupKey = 'newdev:' + sessionKeyHash;
  let storage: Storage | undefined;
  try {
    storage = window.localStorage;
    dedupKey = await browserNotificationDedupKey(session.user.id, getNotificationBrowserId(storage));
    if (storage.getItem('lok-notified:' + dedupKey) === '1') return;
  } catch { /* No persistent recognition in this browser. */ }
  if (deviceNotificationsInFlight.has(dedupKey)) return;
  deviceNotificationsInFlight.add(dedupKey);
  try {
    const response = await fetch('/api/send-email', {
      method: 'POST', keepalive: true,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
      body: JSON.stringify({ template: 'new_device', deviceSummary, dedupKey }),
    });
    if (response.ok) {
      const result = await response.json().catch(() => ({}));
      // Remember recognized browsers even when their first alert was intentionally skipped.
      if (result.messageId || ['deduplicated', 'first_device', 'disabled_by_preference'].includes(result.skipped)) {
        try { storage?.setItem('lok-notified:' + dedupKey, '1'); } catch { /* optional */ }
      }
    }
  } catch { /* Security notifications never block access. */ }
  finally { deviceNotificationsInFlight.delete(dedupKey); }
}

export async function dispatchClientSecurityEmail(
  accessToken: string,
  payload:
    | { template: 'welcome'; dedupKey?: string }
    | { template: 'new_device'; deviceSummary: string; dedupKey?: string }
    | { template: 'security_alert'; eventKey: ServerSecurityEmailEventKey; dedupKey?: string }
): Promise<void> {
  try {
    await fetch('/api/send-email', {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    // Non-blocking notification failure must not break local vault operations
  }
}

export function maybeDispatchWelcomeEmail(session: Session | null | undefined): void {
  if (!session?.user?.id || !session.access_token) return;
  const userWithConfirm = session.user as { email_confirmed_at?: string | null; confirmed_at?: string | null };
  if (!userWithConfirm.email_confirmed_at && !userWithConfirm.confirmed_at) return;

  const userId = session.user.id;
  if (welcomeDispatchedUsers.has(userId) || welcomeInFlightUsers.has(userId)) {
    return;
  }

  const run = fetch('/api/send-email', {
    method: 'POST',
    keepalive: true,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ template: 'welcome' }),
  })
    .then((res) => {
      if (res.ok) {
        welcomeDispatchedUsers.add(userId);
      }
    })
    .catch(() => {
      // Non-blocking: server keeps retryable state if delivery failed cleanly
    })
    .finally(() => {
      welcomeInFlightUsers.delete(userId);
    });

  welcomeInFlightUsers.set(userId, run);
}

export async function requestOtpChallengeApi(
  accessToken: string,
  purpose: OtpPurpose
): Promise<{
  challengeId: string;
  expiresAt: string;
  expiresInMinutes: number;
  cooldownSeconds: number;
}> {
  const body = await postJsonApi(
    '/api/otp-request',
    accessToken,
    { purpose },
    'Unable to send verification code.'
  );
  const expiresAt = typeof body.expiresAt === 'string' ? body.expiresAt : '';
  if (typeof body.challengeId !== 'string' || !body.challengeId || !Number.isFinite(Date.parse(expiresAt))) {
    throw new Error('Verification service returned an invalid code request. Try again after the resend cooldown.');
  }
  return {
    challengeId: body.challengeId,
    expiresAt,
    expiresInMinutes: Number(body.expiresInMinutes ?? 5),
    cooldownSeconds: retryAfterSeconds(body.cooldownSeconds) ?? 60,
  };
}

export async function verifyOtpChallengeApi(
  accessToken: string,
  opts: { challengeId: string; purpose: OtpPurpose; code: string }
): Promise<{ authorizationToken: string; expiresAt: string }> {
  const body = await postJsonApi(
    '/api/otp-verify',
    accessToken,
    opts,
    'Verification code invalid.'
  );
  if (typeof body.authorizationToken !== 'string' || !body.authorizationToken ||
      typeof body.expiresAt !== 'string' || !Number.isFinite(Date.parse(body.expiresAt))) {
    throw new Error('Verification service returned an invalid authorization. Request a fresh code.');
  }
  return {
    authorizationToken: body.authorizationToken,
    expiresAt: body.expiresAt,
  };
}

export async function finalizeVaultRecoveryApi(
  accessToken: string,
  opts: {
    authorizationToken: string;
    currentSessionKeyHash?: string;
    expectedUpdatedAt?: string;
    kdfAlgorithm: 'PBKDF2-SHA256';
    kdfIterations: number;
    kdfSalt: string;
    wrappedVek: string;
    wrapIv: string;
    encryptionVersion: number;
  }
): Promise<{
  config: VaultConfigRecord;
  otherSessionsRevoked: boolean;
  otherSessionsRevokedCount: number;
  emailSent: boolean;
}> {
  const body = await postJsonApi(
    '/api/recovery-complete',
    accessToken,
    opts,
    'Unable to complete recovery authorization on server.'
  );
  return {
    config: body.config as VaultConfigRecord,
    otherSessionsRevoked: Boolean(body.otherSessionsRevoked),
    otherSessionsRevokedCount: Number(body.otherSessionsRevokedCount ?? 0),
    emailSent: Boolean(body.emailSent),
  };
}

export type ServerVaultConfigMutationPayload =
  | {
      action: 'passphrase_rotate';
      expectedUpdatedAt?: string;
      kdfAlgorithm: 'PBKDF2-SHA256';
      kdfIterations: number;
      kdfSalt: string;
      wrappedVek: string;
      wrapIv: string;
      encryptionVersion: number;
    }
  | {
      action: 'recovery_key_enroll' | 'recovery_key_rotate';
      expectedUpdatedAt?: string;
      recoveryWrappedVek: string;
      recoveryWrapIv: string;
      recoveryKdfSalt: string;
      recoveryKeyFingerprint: string;
      recoveryKeyVersion: number;
    }
  | {
      action: 'recovery_key_revoke';
      expectedUpdatedAt?: string;
    };

export async function updateVaultConfigApi(
  accessToken: string,
  payload: ServerVaultConfigMutationPayload & { authorizationToken: string }
): Promise<VaultConfigRecord> {
  const body = await postJsonApi(
    '/api/vault-config',
    accessToken,
    payload,
    'Unable to save encrypted vault configuration.'
  );
  if (!body.config) {
    throw new Error('Unable to save encrypted vault configuration.');
  }
  return body.config as VaultConfigRecord;
}

export async function resetVaultApi(
  accessToken: string,
  confirmationPhrase: 'RESET MY VAULT' | 'DELETE MY VAULT',
  authorizationToken: string
): Promise<{ vaultReset: boolean; emailSent: boolean }> {
  const body = await postJsonApi(
    '/api/vault-config',
    accessToken,
    { action: 'vault_reset', confirmationPhrase, authorizationToken },
    'Unable to reset encrypted vault.'
  );
  return {
    vaultReset: Boolean(body.vaultReset),
    emailSent: Boolean(body.emailSent),
  };
}

export async function deleteAccountPermanentlyApi(
  accessToken: string,
  opts: { authorizationToken: string; confirmationPhrase: 'DELETE MY ACCOUNT' }
): Promise<{ accountDeleted: boolean; emailSent: boolean }> {
  const body = await postJsonApi(
    '/api/delete-account',
    accessToken,
    opts,
    'Unable to permanently delete account.'
  );
  return {
    accountDeleted: Boolean(body.accountDeleted),
    emailSent: Boolean(body.emailSent),
  };
}

const VAULT_CHANNEL_NAME = 'lok-vault-security-sync';

export function broadcastVaultSecurityEvent(
  action: 'lock' | 'signout',
  tabId: string
): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(VAULT_CHANNEL_NAME);
      ch.postMessage({ action, sourceTabId: tabId, ts: Date.now() });
      ch.close();
    }
  } catch {
    // Ignore unsupported BroadcastChannel
  }
}

export function subscribeVaultSecurityBroadcast(
  tabId: string,
  onRemoteAction: (action: 'lock' | 'signout') => void
): () => void {
  if (typeof BroadcastChannel === 'undefined') {
    return () => {};
  }
  const ch = new BroadcastChannel(VAULT_CHANNEL_NAME);
  const handler = (evt: MessageEvent<{ action?: string; sourceTabId?: string }>) => {
    if (!evt.data || evt.data.sourceTabId === tabId) return;
    if (evt.data.action === 'lock' || evt.data.action === 'signout') {
      onRemoteAction(evt.data.action);
    }
  };
  ch.addEventListener('message', handler);
  return () => {
    ch.removeEventListener('message', handler);
    ch.close();
  };
}
