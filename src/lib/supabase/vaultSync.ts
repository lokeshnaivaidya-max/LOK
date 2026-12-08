import type {
  EncryptedCollectionRecord,
  EncryptedVaultRecord,
  SecurityEventRecord,
  SecurityEventType,
  UserPreferences,
  UserSessionRecord,
  VaultConfigRecord,
} from '../../types/vault';
import { getSupabaseClient } from './client';

export class SyncConflictError extends Error {
  serverRevision: number;
  constructor(serverRevision: number) {
    super(`Sync conflict detected (server revision ${serverRevision}).`);
    this.name = 'SyncConflictError';
    this.serverRevision = serverRevision;
  }
}

function requireClient() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured. Please add your project environment variables.');
  }
  return client;
}

function mapVaultConfigRow(row: Record<string, unknown>): VaultConfigRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    kdfAlgorithm: row.kdf_algorithm as VaultConfigRecord['kdfAlgorithm'],
    kdfIterations: Number(row.kdf_iterations),
    kdfSalt: String(row.kdf_salt),
    wrappedVek: String(row.wrapped_vek),
    wrapIv: String(row.wrap_iv),
    encryptionVersion: Number(row.encryption_version),
    recoveryWrappedVek: (row.recovery_wrapped_vek as string | null) ?? null,
    recoveryWrapIv: (row.recovery_wrap_iv as string | null) ?? null,
    recoveryKdfSalt: (row.recovery_kdf_salt as string | null) ?? null,
    recoveryKeyFingerprint: (row.recovery_key_fingerprint as string | null) ?? null,
    recoveryKeyVersion:
      typeof row.recovery_key_version === 'number' ? row.recovery_key_version : 0,
    recoveryEnabledAt: (row.recovery_enabled_at as string | null) ?? null,
    recoveryRotatedAt: (row.recovery_rotated_at as string | null) ?? null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function fetchVaultConfig(userId: string): Promise<VaultConfigRecord | null> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('vault_configs')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  return mapVaultConfigRow(data as Record<string, unknown>);
}

export async function saveVaultConfig(config: VaultConfigRecord): Promise<VaultConfigRecord> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('vault_configs')
    .upsert(
      {
        id: config.id,
        user_id: config.userId,
        kdf_algorithm: config.kdfAlgorithm,
        kdf_iterations: config.kdfIterations,
        kdf_salt: config.kdfSalt,
        wrapped_vek: config.wrappedVek,
        wrap_iv: config.wrapIv,
        encryption_version: config.encryptionVersion,
        recovery_wrapped_vek: config.recoveryWrappedVek ?? null,
        recovery_wrap_iv: config.recoveryWrapIv ?? null,
        recovery_kdf_salt: config.recoveryKdfSalt ?? null,
        recovery_key_fingerprint: config.recoveryKeyFingerprint ?? null,
        recovery_key_version: config.recoveryKeyVersion ?? 0,
        recovery_enabled_at: config.recoveryEnabledAt ?? null,
        recovery_rotated_at: config.recoveryRotatedAt ?? null,
      },
      { onConflict: 'user_id' }
    )
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return mapVaultConfigRow(data as Record<string, unknown>);
}

export async function fetchEncryptedItems(userId: string): Promise<EncryptedVaultRecord[]> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('vault_items')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    ciphertext: row.ciphertext,
    iv: row.iv,
    encryptionVersion: row.encryption_version,
    revision: row.revision,
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function syncEncryptedItem(
  record: EncryptedVaultRecord,
  expectedRevision: number
): Promise<{ revision: number; updatedAt: string }> {
  const supabase = requireClient();
  const { data, error } = await supabase.rpc('sync_vault_item', {
    p_id: record.id,
    p_ciphertext: record.ciphertext,
    p_iv: record.iv,
    p_encryption_version: record.encryptionVersion,
    p_expected_revision: expectedRevision,
    p_deleted_at: record.deletedAt,
  });

  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error('Empty response while syncing vault item.');
  if (row.conflict) {
    throw new SyncConflictError(row.revision);
  }
  return {
    revision: row.revision,
    updatedAt: row.updated_at,
  };
}

export async function deleteEncryptedItemPermanently(
  userId: string,
  itemId: string
): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('vault_items')
    .delete()
    .eq('id', itemId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function fetchEncryptedCollections(
  userId: string
): Promise<EncryptedCollectionRecord[]> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('vault_collections')
    .select('*')
    .eq('user_id', userId)
    .is('deleted_at', null);

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    ciphertext: row.ciphertext,
    iv: row.iv,
    encryptionVersion: row.encryption_version,
    revision: row.revision,
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function upsertEncryptedCollection(
  record: EncryptedCollectionRecord
): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase.from('vault_collections').upsert({
    id: record.id,
    user_id: record.userId,
    ciphertext: record.ciphertext,
    iv: record.iv,
    encryption_version: record.encryptionVersion,
    revision: record.revision,
    deleted_at: record.deletedAt,
  });
  if (error) throw new Error(error.message);
}

export async function deleteEncryptedCollection(
  userId: string,
  collectionId: string
): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('vault_collections')
    .delete()
    .eq('id', collectionId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  theme: 'light',
  autoLockMinutes: 10,
  revealDurationSeconds: 20,
  clipboardClearSeconds: 30,
  passwordHistoryEnabled: true,
  passwordHistoryLimit: 5,
  emailSecurityAlerts: true,
  emailNewDeviceAlerts: true,
};

export async function fetchUserPreferences(userId: string): Promise<UserPreferences> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('user_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) {
    return { ...DEFAULT_USER_PREFERENCES };
  }

  return {
    theme: data.theme ?? 'light',
    autoLockMinutes: data.auto_lock_minutes ?? 10,
    revealDurationSeconds: data.reveal_duration_seconds ?? 20,
    clipboardClearSeconds: data.clipboard_clear_seconds ?? 30,
    passwordHistoryEnabled: data.password_history_enabled ?? true,
    passwordHistoryLimit: data.password_history_limit ?? 5,
    emailSecurityAlerts: data.email_security_alerts ?? true,
    emailNewDeviceAlerts: data.email_new_device_alerts ?? true,
  };
}

export async function saveUserPreferences(
  userId: string,
  prefs: UserPreferences
): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase.from('user_preferences').upsert({
    user_id: userId,
    theme: prefs.theme,
    auto_lock_minutes: prefs.autoLockMinutes,
    reveal_duration_seconds: prefs.revealDurationSeconds,
    clipboard_clear_seconds: prefs.clipboardClearSeconds,
    password_history_enabled: prefs.passwordHistoryEnabled,
    password_history_limit: prefs.passwordHistoryLimit,
    email_security_alerts: prefs.emailSecurityAlerts,
    email_new_device_alerts: prefs.emailNewDeviceAlerts,
  });
  if (error) throw new Error(error.message);
}

export async function logNonSensitiveSecurityEvent(
  userId: string,
  eventType: SecurityEventType,
  meta?: { eventSummary?: string; deviceSummary?: string }
): Promise<void> {
  const supabase = requireClient();
  await supabase.from('security_events').insert({
    user_id: userId,
    event_type: eventType,
    event_summary: meta?.eventSummary ? meta.eventSummary.slice(0, 200) : null,
    device_summary: meta?.deviceSummary ? meta.deviceSummary.slice(0, 160) : null,
  });
}

export async function fetchSecurityEvents(
  userId: string,
  limit = 40
): Promise<SecurityEventRecord[]> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('security_events')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    userId: row.user_id,
    eventType: row.event_type as SecurityEventType,
    eventSummary: row.event_summary ?? null,
    deviceSummary: row.device_summary ?? null,
    readAt: row.read_at ?? null,
    createdAt: row.created_at,
  }));
}

export async function markSecurityEventsRead(eventIds?: string[]): Promise<void> {
  const supabase = requireClient();
  await supabase.rpc('mark_security_events_read', {
    p_event_ids: eventIds ?? null,
  });
}

export async function fetchUserSessions(
  userId: string,
  currentSessionKeyHash?: string
): Promise<UserSessionRecord[]> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('user_sessions')
    .select('*')
    .eq('user_id', userId)
    .order('last_active_at', { ascending: false })
    .limit(30);

  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    userId: row.user_id,
    sessionKeyHash: row.session_key_hash,
    deviceType: row.device_type,
    browserName: row.browser_name,
    osName: row.os_name,
    userAgentSummary: row.user_agent_summary,
    lastActiveAt: row.last_active_at,
    revokedAt: row.revoked_at ?? null,
    revokedScope: row.revoked_scope ?? null,
    createdAt: row.created_at,
    isCurrent: Boolean(currentSessionKeyHash && row.session_key_hash === currentSessionKeyHash),
  }));
}

export async function revokeOtherUserSessionsRpc(keepSessionKeyHash: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase.rpc('revoke_other_user_sessions', {
    p_keep_session_key_hash: keepSessionKeyHash,
  });
  if (error) throw new Error(error.message);
}

export async function deleteEntireUserVault(userId: string): Promise<void> {
  const supabase = requireClient();
  const [itemsRes, colsRes, cfgRes] = await Promise.all([
    supabase.from('vault_items').delete().eq('user_id', userId),
    supabase.from('vault_collections').delete().eq('user_id', userId),
    supabase.from('vault_configs').delete().eq('user_id', userId),
  ]);
  if (itemsRes.error) throw new Error(itemsRes.error.message);
  if (colsRes.error) throw new Error(colsRes.error.message);
  if (cfgRes.error) throw new Error(cfgRes.error.message);
}
