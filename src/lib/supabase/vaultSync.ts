import type {
  EncryptedCollectionRecord,
  EncryptedVaultRecord,
  UserPreferences,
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

export async function fetchVaultConfig(userId: string): Promise<VaultConfigRecord | null> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('vault_configs')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  return {
    id: data.id,
    userId: data.user_id,
    kdfAlgorithm: data.kdf_algorithm,
    kdfIterations: data.kdf_iterations,
    kdfSalt: data.kdf_salt,
    wrappedVek: data.wrapped_vek,
    wrapIv: data.wrap_iv,
    encryptionVersion: data.encryption_version,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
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
      },
      { onConflict: 'user_id' }
    )
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return {
    id: data.id,
    userId: data.user_id,
    kdfAlgorithm: data.kdf_algorithm,
    kdfIterations: data.kdf_iterations,
    kdfSalt: data.kdf_salt,
    wrappedVek: data.wrapped_vek,
    wrapIv: data.wrap_iv,
    encryptionVersion: data.encryption_version,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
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

export async function fetchUserPreferences(userId: string): Promise<UserPreferences> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('user_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) {
    return {
      theme: 'system',
      autoLockMinutes: 10,
      revealDurationSeconds: 20,
      clipboardClearSeconds: 30,
    };
  }

  return {
    theme: data.theme,
    autoLockMinutes: data.auto_lock_minutes,
    revealDurationSeconds: data.reveal_duration_seconds,
    clipboardClearSeconds: data.clipboard_clear_seconds,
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
  });
  if (error) throw new Error(error.message);
}

export async function logNonSensitiveSecurityEvent(
  userId: string,
  eventType:
    | 'vault_initialized'
    | 'passphrase_rotated'
    | 'backup_exported'
    | 'backup_imported'
    | 'vault_reset'
): Promise<void> {
  const supabase = requireClient();
  await supabase.from('security_events').insert({
    user_id: userId,
    event_type: eventType,
  });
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
