import type { Session } from '@supabase/supabase-js';
import type { VaultConfigRecord } from '../../types/vault';
import type { ServerSecurityEmailEventKey } from '../email/templates';
import { getSupabaseClient } from './client';
import { logNonSensitiveSecurityEvent } from './vaultSync';

export type OtpPurpose =
  | 'vault_recovery'
  | 'recovery_key_manage'
  | 'mfa_manage'
  | 'account_delete';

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

export async function registerOrTouchCurrentSession(
  session: Session
): Promise<{ sessionKeyHash: string; isNewSession: boolean; deviceSummary: string }> {
  const supabase = getSupabaseClient();
  const device = parseDeviceMetadata(
    typeof navigator !== 'undefined' ? navigator.userAgent : ''
  );
  const sessionKeyHash = await computeClientSessionKeyHash(session);
  if (!supabase) {
    return { sessionKeyHash, isNewSession: false, deviceSummary: device.summary };
  }

  const { data: activeRpc, error: activeRpcErr } = await supabase.rpc('is_current_session_active');
  if (!activeRpcErr && activeRpc === false) {
    throw new Error('SESSION_REVOKED');
  }

  const { data: existing } = await supabase
    .from('user_sessions')
    .select('id, revoked_at')
    .eq('user_id', session.user.id)
    .eq('session_key_hash', sessionKeyHash)
    .maybeSingle();

  if (existing?.revoked_at) {
    throw new Error('SESSION_REVOKED');
  }

  if (existing?.id) {
    const { error: updErr } = await supabase
      .from('user_sessions')
      .update({
        last_active_at: new Date().toISOString(),
        device_type: device.deviceType,
        browser_name: device.browserName,
        os_name: device.osName,
        user_agent_summary: device.summary,
      })
      .eq('id', existing.id);

    if (updErr) {
      const { data: recheck } = await supabase.rpc('is_current_session_active');
      if (recheck === false) {
        throw new Error('SESSION_REVOKED');
      }
    }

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
    const { data: recheck } = await supabase.rpc('is_current_session_active');
    if (recheck === false) {
      throw new Error('SESSION_REVOKED');
    }
  } else {
    await logNonSensitiveSecurityEvent(session.user.id, 'new_device', {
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

export async function requestOtpChallengeApi(
  accessToken: string,
  purpose: OtpPurpose
): Promise<{
  challengeId: string;
  expiresAt: string;
  expiresInMinutes: number;
  cooldownSeconds: number;
}> {
  const res = await fetch('/api/otp-request', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ purpose }),
  });

  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      typeof body.error === 'string' ? body.error : 'Unable to send verification code.'
    );
  }

  return {
    challengeId: String(body.challengeId),
    expiresAt: String(body.expiresAt),
    expiresInMinutes: Number(body.expiresInMinutes ?? 5),
    cooldownSeconds: Number(body.cooldownSeconds ?? 60),
  };
}

export async function verifyOtpChallengeApi(
  accessToken: string,
  opts: { challengeId: string; purpose: OtpPurpose; code: string }
): Promise<{ authorizationToken: string; expiresAt: string }> {
  const res = await fetch('/api/otp-verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(opts),
  });

  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(typeof body.error === 'string' ? body.error : 'Verification code invalid.');
  }

  return {
    authorizationToken: String(body.authorizationToken),
    expiresAt: String(body.expiresAt),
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
  const res = await fetch('/api/recovery-complete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(opts),
  });

  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      typeof body.error === 'string'
        ? body.error
        : 'Unable to complete recovery authorization on server.'
    );
  }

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
  payload: ServerVaultConfigMutationPayload
): Promise<VaultConfigRecord> {
  const res = await fetch('/api/vault-config', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });

  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || !body.config) {
    throw new Error(
      typeof body.error === 'string' ? body.error : 'Unable to save encrypted vault configuration.'
    );
  }

  return body.config as VaultConfigRecord;
}

export async function resetVaultApi(
  accessToken: string,
  confirmationPhrase: 'RESET MY VAULT' | 'DELETE MY VAULT'
): Promise<{ vaultReset: boolean; emailSent: boolean }> {
  const res = await fetch('/api/vault-config', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      action: 'vault_reset',
      confirmationPhrase,
    }),
  });

  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      typeof body.error === 'string' ? body.error : 'Unable to reset encrypted vault.'
    );
  }

  return {
    vaultReset: Boolean(body.vaultReset),
    emailSent: Boolean(body.emailSent),
  };
}

export async function deleteAccountPermanentlyApi(
  accessToken: string,
  opts: { authorizationToken: string; confirmationPhrase: 'DELETE MY ACCOUNT' }
): Promise<{ accountDeleted: boolean; emailSent: boolean }> {
  const res = await fetch('/api/delete-account', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(opts),
  });

  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      typeof body.error === 'string' ? body.error : 'Unable to permanently delete account.'
    );
  }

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
