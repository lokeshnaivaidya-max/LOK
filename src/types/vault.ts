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
