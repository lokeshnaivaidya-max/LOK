export type ThemePreference = 'light' | 'dark' | 'system';

export type CredentialType =
  | 'login'
  | 'financial'
  | 'card'
  | 'developer'
  | 'wifi'
  | 'note'
  | 'license'
  | 'college'
  | 'gaming'
  | 'personal';

export type BuiltInCategory =
  | 'email'
  | 'social'
  | 'developer'
  | 'banking'
  | 'cards'
  | 'wifi'
  | 'api_keys'
  | 'college'
  | 'gaming'
  | 'notes'
  | 'personal';

export type SidebarSection =
  | 'overview'
  | 'all'
  | 'favorites'
  | 'recent'
  | BuiltInCategory
  | `collection:${string}`
  | 'generator'
  | 'security'
  | 'trash'
  | 'settings';

export interface CustomField {
  id: string;
  label: string;
  value: string;
  sensitive: boolean;
}

export interface PasswordHistoryEntry {
  id: string;
  password: string;
  changedAt: string;
}

export interface VaultItem {
  id: string;
  type: CredentialType;
  category: BuiltInCategory;
  collectionId: string | null;
  title: string;
  accountName: string;
  username: string;
  email: string;
  password: string;
  websiteUrl: string;
  notes: string;
  tags: string[];
  customFields: CustomField[];
  passwordHistory?: PasswordHistoryEntry[];
  // Financial fields
  bankName?: string;
  accountNumber?: string;
  routingCode?: string;
  // Payment card fields (strictly no CVV stored)
  cardholderName?: string;
  cardNumber?: string;
  expirationDate?: string;
  cardBrand?: string;
  // Developer fields
  apiKey?: string;
  accessToken?: string;
  sshKey?: string;
  databaseUri?: string;
  recoveryCodes?: string;
  envVariables?: string;
  // Wi-Fi fields
  wifiSsid?: string;
  wifiSecurity?: 'WPA3' | 'WPA2' | 'WEP' | 'Open';
  // License / College / Gaming / Personal
  licenseKey?: string;
  institution?: string;
  studentId?: string;
  gamingPlatform?: string;
  gamertag?: string;
  fullName?: string;
  phone?: string;
  address?: string;
  // Local brand recognition & optional raster custom logo (stored strictly inside encrypted payload)
  brandId?: string;
  customLogoDataUrl?: string;
  // Operational metadata (inside encrypted payload)
  favorite: boolean;
  trashedAt: string | null;
  createdAt: string;
  updatedAt: string;
  passwordUpdatedAt: string;
  revision: number;
}

export interface CustomCollection {
  id: string;
  name: string;
  accent: 'sage' | 'lavender' | 'neutral';
  createdAt: string;
  updatedAt: string;
  revision: number;
}

export interface VaultConfigRecord {
  id: string;
  userId: string;
  kdfAlgorithm: 'PBKDF2-SHA256';
  kdfIterations: number;
  kdfSalt: string;
  wrappedVek: string;
  wrapIv: string;
  encryptionVersion: number;
  // Optional client-side Personal Recovery Kit wrap metadata (never stores raw recovery key)
  recoveryWrappedVek?: string | null;
  recoveryWrapIv?: string | null;
  recoveryKdfSalt?: string | null;
  recoveryKeyFingerprint?: string | null;
  recoveryKeyVersion?: number;
  recoveryEnabledAt?: string | null;
  recoveryRotatedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EncryptedVaultRecord {
  id: string;
  userId: string;
  ciphertext: string;
  iv: string;
  encryptionVersion: number;
  revision: number;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EncryptedCollectionRecord {
  id: string;
  userId: string;
  ciphertext: string;
  iv: string;
  encryptionVersion: number;
  revision: number;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  theme: ThemePreference;
  autoLockMinutes: number;
  revealDurationSeconds: number;
  clipboardClearSeconds: number;
  passwordHistoryEnabled: boolean;
  passwordHistoryLimit: number;
  emailSecurityAlerts: boolean;
  emailNewDeviceAlerts: boolean;
}

export type SecurityEventType =
  | 'vault_initialized'
  | 'passphrase_rotated'
  | 'passphrase_recovered'
  | 'recovery_key_created'
  | 'recovery_key_rotated'
  | 'recovery_key_revoked'
  | 'mfa_enabled'
  | 'mfa_disabled'
  | 'new_device'
  | 'sessions_revoked'
  | 'backup_exported'
  | 'backup_imported'
  | 'passwords_imported'
  | 'vault_reset';

export interface SecurityEventRecord {
  id: string;
  userId: string;
  eventType: SecurityEventType;
  eventSummary?: string | null;
  deviceSummary?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export interface UserSessionRecord {
  id: string;
  userId: string;
  sessionKeyHash: string;
  deviceType: 'Desktop' | 'Mobile' | 'Tablet' | 'Browser';
  browserName: string;
  osName: string;
  userAgentSummary: string;
  lastActiveAt: string;
  revokedAt?: string | null;
  revokedScope?: string | null;
  createdAt: string;
  isCurrent?: boolean;
}

export interface EncryptedBackupFile {
  format: 'lok-encrypted-backup';
  version: number;
  exportedAt: string;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'conflict' | 'error';

export type OAuthProviderId = 'google' | 'github';
