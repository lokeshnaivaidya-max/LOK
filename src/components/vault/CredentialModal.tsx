import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, RefreshCw, Trash2, X } from 'lucide-react';
import type {
  BuiltInCategory,
  CredentialType,
  CustomCollection,
  CustomField,
  VaultItem,
} from '../../types/vault';
import { DEFAULT_GENERATOR_OPTIONS, generateSecret } from '../../lib/crypto/passwordGenerator';
import { vaultItemInputSchema } from '../../lib/security/validation';
import { CATEGORY_LABELS } from './VaultSidebar';

interface CredentialModalProps {
  open: boolean;
  initialItem: VaultItem | null;
  prefilledPassword?: string;
  defaultCategory?: BuiltInCategory;
  collections: CustomCollection[];
  onClose: () => void;
  onSave: (item: VaultItem) => void;
}

const TYPE_OPTIONS: Array<{ value: CredentialType; label: string; defaultCat: BuiltInCategory }> = [
  { value: 'login', label: 'Website / App Login', defaultCat: 'email' },
  { value: 'financial', label: 'Financial / Bank Account', defaultCat: 'banking' },
  { value: 'card', label: 'Payment Card (No CVV)', defaultCat: 'cards' },
  { value: 'developer', label: 'Developer / API Credential', defaultCat: 'developer' },
  { value: 'wifi', label: 'Wi-Fi Network', defaultCat: 'wifi' },
  { value: 'note', label: 'Secure Note', defaultCat: 'notes' },
  { value: 'license', label: 'Software License Key', defaultCat: 'developer' },
  { value: 'college', label: 'College Account', defaultCat: 'college' },
  { value: 'gaming', label: 'Gaming Account', defaultCat: 'gaming' },
  { value: 'personal', label: 'Personal Information', defaultCat: 'personal' },
];

export const CredentialModal: React.FC<CredentialModalProps> = ({
  open,
  initialItem,
  prefilledPassword,
  defaultCategory = 'email',
  collections,
  onClose,
  onSave,
}) => {
  const [type, setType] = useState<CredentialType>('login');
  const [category, setCategory] = useState<BuiltInCategory>(defaultCategory);
  const [collectionId, setCollectionId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [accountName, setAccountName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [customFields, setCustomFields] = useState<CustomField[]>([]);

  // Specialized fields
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [routingCode, setRoutingCode] = useState('');
  const [cardholderName, setCardholderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expirationDate, setExpirationDate] = useState('');
  const [cardBrand, setCardBrand] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [databaseUri, setDatabaseUri] = useState('');
  const [sshKey, setSshKey] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState('');
  const [envVariables, setEnvVariables] = useState('');
  const [wifiSsid, setWifiSsid] = useState('');
  const [wifiSecurity, setWifiSecurity] = useState<'WPA3' | 'WPA2' | 'WEP' | 'Open'>('WPA3');
  const [licenseKey, setLicenseKey] = useState('');
  const [institution, setInstitution] = useState('');
  const [studentId, setStudentId] = useState('');
  const [gamingPlatform, setGamingPlatform] = useState('');
  const [gamertag, setGamertag] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialItem) {
      setType(initialItem.type);
      setCategory(initialItem.category);
      setCollectionId(initialItem.collectionId ?? '');
      setTitle(initialItem.title);
      setAccountName(initialItem.accountName);
      setUsername(initialItem.username);
      setEmail(initialItem.email);
      setPassword(initialItem.password);
      setWebsiteUrl(initialItem.websiteUrl);
      setNotes(initialItem.notes);
      setTagsText(initialItem.tags.join(', '));
      setCustomFields(initialItem.customFields);
      setBankName(initialItem.bankName ?? '');
      setAccountNumber(initialItem.accountNumber ?? '');
      setRoutingCode(initialItem.routingCode ?? '');
      setCardholderName(initialItem.cardholderName ?? '');
      setCardNumber(initialItem.cardNumber ?? '');
      setExpirationDate(initialItem.expirationDate ?? '');
      setCardBrand(initialItem.cardBrand ?? '');
      setApiKey(initialItem.apiKey ?? '');
      setAccessToken(initialItem.accessToken ?? '');
      setDatabaseUri(initialItem.databaseUri ?? '');
      setSshKey(initialItem.sshKey ?? '');
      setRecoveryCodes(initialItem.recoveryCodes ?? '');
      setEnvVariables(initialItem.envVariables ?? '');
      setWifiSsid(initialItem.wifiSsid ?? '');
      setWifiSecurity(initialItem.wifiSecurity ?? 'WPA3');
      setLicenseKey(initialItem.licenseKey ?? '');
      setInstitution(initialItem.institution ?? '');
      setStudentId(initialItem.studentId ?? '');
      setGamingPlatform(initialItem.gamingPlatform ?? '');
      setGamertag(initialItem.gamertag ?? '');
      setFullName(initialItem.fullName ?? '');
      setPhone(initialItem.phone ?? '');
      setAddress(initialItem.address ?? '');
    } else {
      setType('login');
      setCategory(defaultCategory);
      setCollectionId('');
      setTitle('');
      setAccountName('');
      setUsername('');
      setEmail('');
      setPassword(prefilledPassword ?? '');
      setWebsiteUrl('');
      setNotes('');
      setTagsText('');
      setCustomFields([]);
      setBankName('');
      setAccountNumber('');
      setRoutingCode('');
      setCardholderName('');
      setCardNumber('');
      setExpirationDate('');
      setCardBrand('');
      setApiKey('');
      setAccessToken('');
      setDatabaseUri('');
      setSshKey('');
      setRecoveryCodes('');
      setEnvVariables('');
      setWifiSsid('');
      setWifiSecurity('WPA3');
      setLicenseKey('');
      setInstitution('');
      setStudentId('');
      setGamingPlatform('');
      setGamertag('');
      setFullName('');
      setPhone('');
      setAddress('');
    }
  }, [open, initialItem, prefilledPassword, defaultCategory]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const parsed = vaultItemInputSchema.safeParse({
      title,
      type,
      category,
      collectionId: collectionId || null,
      accountName,
      username,
      email,
      password,
      websiteUrl,
      notes,
      tags,
      customFields,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the form fields.');
      return;
    }

    const now = new Date().toISOString();
    const passwordChanged = !initialItem || initialItem.password !== password;

    const saved: VaultItem = {
      id: initialItem?.id ?? globalThis.crypto.randomUUID(),
      type,
      category,
      collectionId: collectionId || null,
      title: parsed.data.title,
      accountName: accountName.trim(),
      username: username.trim(),
      email: email.trim(),
      password,
      websiteUrl: websiteUrl.trim(),
      notes,
      tags,
      customFields,
      bankName: bankName.trim() || undefined,
      accountNumber: accountNumber.trim() || undefined,
      routingCode: routingCode.trim() || undefined,
      cardholderName: cardholderName.trim() || undefined,
      cardNumber: cardNumber.trim() || undefined,
      expirationDate: expirationDate.trim() || undefined,
      cardBrand: cardBrand.trim() || undefined,
      apiKey: apiKey.trim() || undefined,
      accessToken: accessToken.trim() || undefined,
      databaseUri: databaseUri.trim() || undefined,
      sshKey: sshKey.trim() || undefined,
      recoveryCodes: recoveryCodes.trim() || undefined,
      envVariables: envVariables.trim() || undefined,
      wifiSsid: wifiSsid.trim() || undefined,
      wifiSecurity: type === 'wifi' ? wifiSecurity : undefined,
      licenseKey: licenseKey.trim() || undefined,
      institution: institution.trim() || undefined,
      studentId: studentId.trim() || undefined,
      gamingPlatform: gamingPlatform.trim() || undefined,
      gamertag: gamertag.trim() || undefined,
      fullName: fullName.trim() || undefined,
      phone: phone.trim() || undefined,
      address: address.trim() || undefined,
      favorite: initialItem?.favorite ?? false,
      trashedAt: initialItem?.trashedAt ?? null,
      createdAt: initialItem?.createdAt ?? now,
      updatedAt: now,
      passwordUpdatedAt: passwordChanged ? now : initialItem.passwordUpdatedAt,
      revision: initialItem?.revision ?? 1,
    };

    onSave(saved);
    onClose();
  };

  const inputClass =
    'w-full rounded-xl border border-[#191919]/14 dark:border-[#F4F4F0]/14 bg-[#F5F3E9]/60 dark:bg-[#101110] px-3 py-2 text-sm text-[#191919] dark:text-[#F4F4F0] focus:outline-none focus:ring-1 focus:ring-[#191919] dark:focus:ring-[#B8C9B7]';
  const labelClass = 'block text-xs font-medium text-[#777B72] dark:text-[#A4AAA1] mb-1';

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={initialItem ? 'Edit credential' : 'Add credential'}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#101110]/50 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#191919]/15 dark:border-[#F4F4F0]/15 bg-[#FDFCF8] dark:bg-[#191B19] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#191919]/10 dark:border-[#F4F4F0]/10 px-6 py-4">
              <h2 className="font-serif text-2xl text-[#191919] dark:text-[#F4F4F0]">
                {initialItem ? `Edit ${initialItem.title}` : 'New Vault Entry'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#777B72] hover:bg-[#191919]/6 dark:text-[#A4AAA1] dark:hover:bg-[#F4F4F0]/8 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {error && (
                <div className="rounded-xl border border-[#B94A48]/40 bg-[#B94A48]/10 px-3.5 py-2.5 text-xs text-[#B94A48]">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="cred-type" className={labelClass}>
                    Credential Type
                  </label>
                  <select
                    id="cred-type"
                    value={type}
                    onChange={(e) => {
                      const next = e.target.value as CredentialType;
                      setType(next);
                      const found = TYPE_OPTIONS.find((t) => t.value === next);
                      if (found && !initialItem) setCategory(found.defaultCat);
                    }}
                    className={inputClass}
                  >
                    {TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="cred-category" className={labelClass}>
                    Category
                  </label>
                  <select
                    id="cred-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as BuiltInCategory)}
                    className={inputClass}
                  >
                    {Object.entries(CATEGORY_LABELS).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="cred-collection" className={labelClass}>
                    Collection
                  </label>
                  <select
                    id="cred-collection"
                    value={collectionId}
                    onChange={(e) => setCollectionId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">None</option>
                    {collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cred-title" className={labelClass}>
                    Title *
                  </label>
                  <input
                    id="cred-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. GitHub, Meridian Bank, Home Wi-Fi"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="cred-account" className={labelClass}>
                    Account Name
                  </label>
                  <input
                    id="cred-account"
                    type="text"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="Optional label"
                    className={inputClass}
                  />
                </div>
              </div>

              {type !== 'card' && type !== 'note' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cred-username" className={labelClass}>
                      Username
                    </label>
                    <input
                      id="cred-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="cred-email" className={labelClass}>
                      Email
                    </label>
                    <input
                      id="cred-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              {type !== 'card' && type !== 'note' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="cred-password" className="text-xs font-medium text-[#777B72] dark:text-[#A4AAA1]">
                      Password / Secret
                    </label>
                    <button
                      type="button"
                      onClick={() => setPassword(generateSecret(DEFAULT_GENERATOR_OPTIONS))}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#191919] dark:text-[#B8C9B7] hover:underline cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      <span>Generate strong password</span>
                    </button>
                  </div>
                  <input
                    id="cred-password"
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Encrypted locally with AES-256-GCM"
                    className={`${inputClass} font-mono`}
                  />
                </div>
              )}

              {/* Type-specific sections */}
              {type === 'financial' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="cred-bank" className={labelClass}>
                      Bank Name
                    </label>
                    <input
                      id="cred-bank"
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="cred-acct-num" className={labelClass}>
                      Account Number
                    </label>
                    <input
                      id="cred-acct-num"
                      type="text"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label htmlFor="cred-routing" className={labelClass}>
                      Routing / Sort Code
                    </label>
                    <input
                      id="cred-routing"
                      type="text"
                      value={routingCode}
                      onChange={(e) => setRoutingCode(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>
              )}

              {type === 'card' && (
                <div className="space-y-3">
                  <p className="text-xs text-[#777B72] dark:text-[#A4AAA1]">
                    By design, LOK does not store payment card CVV security codes.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="cred-cardholder" className={labelClass}>
                        Cardholder Name
                      </label>
                      <input
                        id="cred-cardholder"
                        type="text"
                        value={cardholderName}
                        onChange={(e) => setCardholderName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="cred-card-num" className={labelClass}>
                        Card Number
                      </label>
                      <input
                        id="cred-card-num"
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                    <div>
                      <label htmlFor="cred-card-exp" className={labelClass}>
                        Expiration (MM/YY)
                      </label>
                      <input
                        id="cred-card-exp"
                        type="text"
                        placeholder="09/29"
                        value={expirationDate}
                        onChange={(e) => setExpirationDate(e.target.value)}
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                    <div>
                      <label htmlFor="cred-card-brand" className={labelClass}>
                        Network
                      </label>
                      <input
                        id="cred-card-brand"
                        type="text"
                        placeholder="Visa / Mastercard"
                        value={cardBrand}
                        onChange={(e) => setCardBrand(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              )}

              {type === 'developer' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="cred-api-key" className={labelClass}>
                        API Key
                      </label>
                      <input
                        id="cred-api-key"
                        type="text"
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                    <div>
                      <label htmlFor="cred-token" className={labelClass}>
                        Access Token
                      </label>
                      <input
                        id="cred-token"
                        type="text"
                        value={accessToken}
                        onChange={(e) => setAccessToken(e.target.value)}
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="cred-db-uri" className={labelClass}>
                      Database URI
                    </label>
                    <input
                      id="cred-db-uri"
                      type="text"
                      value={databaseUri}
                      onChange={(e) => setDatabaseUri(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="cred-ssh" className={labelClass}>
                        SSH Credential
                      </label>
                      <textarea
                        id="cred-ssh"
                        rows={2}
                        value={sshKey}
                        onChange={(e) => setSshKey(e.target.value)}
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                    <div>
                      <label htmlFor="cred-env" className={labelClass}>
                        Environment Variables
                      </label>
                      <textarea
                        id="cred-env"
                        rows={2}
                        value={envVariables}
                        onChange={(e) => setEnvVariables(e.target.value)}
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="cred-recovery" className={labelClass}>
                      Recovery Codes
                    </label>
                    <textarea
                      id="cred-recovery"
                      rows={2}
                      value={recoveryCodes}
                      onChange={(e) => setRecoveryCodes(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>
              )}

              {type === 'wifi' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cred-ssid" className={labelClass}>
                      Network Name (SSID)
                    </label>
                    <input
                      id="cred-ssid"
                      type="text"
                      value={wifiSsid}
                      onChange={(e) => setWifiSsid(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label htmlFor="cred-wifi-sec" className={labelClass}>
                      Security Protocol
                    </label>
                    <select
                      id="cred-wifi-sec"
                      value={wifiSecurity}
                      onChange={(e) =>
                        setWifiSecurity(e.target.value as 'WPA3' | 'WPA2' | 'WEP' | 'Open')
                      }
                      className={inputClass}
                    >
                      <option value="WPA3">WPA3</option>
                      <option value="WPA2">WPA2</option>
                      <option value="WEP">WEP</option>
                      <option value="Open">Open</option>
                    </select>
                  </div>
                </div>
              )}

              {type === 'license' && (
                <div>
                  <label htmlFor="cred-license" className={labelClass}>
                    License Key
                  </label>
                  <input
                    id="cred-license"
                    type="text"
                    value={licenseKey}
                    onChange={(e) => setLicenseKey(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              )}

              {type === 'college' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cred-inst" className={labelClass}>
                      Institution
                    </label>
                    <input
                      id="cred-inst"
                      type="text"
                      value={institution}
                      onChange={(e) => setInstitution(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="cred-student-id" className={labelClass}>
                      Student ID
                    </label>
                    <input
                      id="cred-student-id"
                      type="text"
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>
              )}

              {type === 'gaming' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cred-platform" className={labelClass}>
                      Gaming Platform
                    </label>
                    <input
                      id="cred-platform"
                      type="text"
                      value={gamingPlatform}
                      onChange={(e) => setGamingPlatform(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="cred-gamertag" className={labelClass}>
                      Gamertag / Handle
                    </label>
                    <input
                      id="cred-gamertag"
                      type="text"
                      value={gamertag}
                      onChange={(e) => setGamertag(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>
              )}

              {type === 'personal' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="cred-fullname" className={labelClass}>
                      Full Name
                    </label>
                    <input
                      id="cred-fullname"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="cred-phone" className={labelClass}>
                      Phone
                    </label>
                    <input
                      id="cred-phone"
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label htmlFor="cred-address" className={labelClass}>
                      Address
                    </label>
                    <input
                      id="cred-address"
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              {type !== 'note' && type !== 'card' && (
                <div>
                  <label htmlFor="cred-url" className={labelClass}>
                    Website URL
                  </label>
                  <input
                    id="cred-url"
                    type="text"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://example.com"
                    className={inputClass}
                  />
                </div>
              )}

              <div>
                <label htmlFor="cred-tags" className={labelClass}>
                  Tags (comma separated)
                </label>
                <input
                  id="cred-tags"
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="work, ssh, primary"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="cred-notes" className={labelClass}>
                  Private Notes
                </label>
                <textarea
                  id="cred-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className={inputClass}
                />
              </div>

              {/* Custom fields */}
              <div className="space-y-2 pt-2 border-t border-[#191919]/10 dark:border-[#F4F4F0]/10">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#777B72] dark:text-[#A4AAA1]">
                    Custom Fields
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomFields((prev) => [
                        ...prev,
                        {
                          id: globalThis.crypto.randomUUID(),
                          label: '',
                          value: '',
                          sensitive: true,
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium hover:underline cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add field</span>
                  </button>
                </div>

                {customFields.map((field, index) => (
                  <div key={field.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      placeholder="Label"
                      value={field.label}
                      onChange={(e) =>
                        setCustomFields((prev) =>
                          prev.map((f, i) => (i === index ? { ...f, label: e.target.value } : f))
                        )
                      }
                      className={`col-span-4 ${inputClass}`}
                    />
                    <input
                      type="text"
                      placeholder="Value"
                      value={field.value}
                      onChange={(e) =>
                        setCustomFields((prev) =>
                          prev.map((f, i) => (i === index ? { ...f, value: e.target.value } : f))
                        )
                      }
                      className={`col-span-5 ${inputClass} font-mono`}
                    />
                    <label className="col-span-2 flex items-center gap-1 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={field.sensitive}
                        onChange={(e) =>
                          setCustomFields((prev) =>
                            prev.map((f, i) =>
                              i === index ? { ...f, sensitive: e.target.checked } : f
                            )
                          )
                        }
                      />
                      <span>Mask</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomFields((prev) => prev.filter((_, i) => i !== index))
                      }
                      aria-label="Remove custom field"
                      className="col-span-1 flex justify-center text-[#777B72] hover:text-[#B94A48] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#191919]/10 dark:border-[#F4F4F0]/10">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-[#191919]/14 dark:border-[#F4F4F0]/14 px-4 py-2 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#191919] dark:bg-[#B8C9B7] px-5 py-2 text-xs font-medium text-[#F5F3E9] dark:text-[#101110] cursor-pointer"
                >
                  {initialItem ? 'Save Changes' : 'Encrypt & Save'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
