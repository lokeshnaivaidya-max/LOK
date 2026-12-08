import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Plus, Trash2 } from 'lucide-react';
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

type FormTab = 'login' | 'api_key' | 'note' | 'wifi' | 'card' | 'custom';

interface CredentialFormViewProps {
  initialItem: VaultItem | null;
  prefilledPassword?: string;
  defaultCategory?: BuiltInCategory;
  collections: CustomCollection[];
  breadcrumbSection: string;
  onCancel: () => void;
  onSave: (item: VaultItem) => Promise<void> | void;
}

const TABS: Array<{ id: FormTab; label: string }> = [
  { id: 'login', label: 'Login' },
  { id: 'api_key', label: 'API key' },
  { id: 'note', label: 'Secure note' },
  { id: 'wifi', label: 'Wi-Fi' },
  { id: 'card', label: 'Card' },
  { id: 'custom', label: 'Custom' },
];

const CUSTOM_SUBTYPES: Array<{ value: CredentialType; label: string; defaultCat: BuiltInCategory }> = [
  { value: 'financial', label: 'Financial / Bank Account', defaultCat: 'banking' },
  { value: 'college', label: 'College Account', defaultCat: 'college' },
  { value: 'gaming', label: 'Gaming Account', defaultCat: 'gaming' },
  { value: 'personal', label: 'Personal Identity', defaultCat: 'personal' },
  { value: 'license', label: 'Software License Key', defaultCat: 'developer' },
];

function tabFromItem(item: VaultItem | null, defaultCategory: BuiltInCategory): FormTab {
  if (!item) {
    if (defaultCategory === 'api_keys' || defaultCategory === 'developer') return 'api_key';
    if (defaultCategory === 'notes') return 'note';
    if (defaultCategory === 'wifi') return 'wifi';
    if (defaultCategory === 'cards') return 'card';
    return 'login';
  }
  if (item.type === 'developer') return 'api_key';
  if (item.type === 'note') return 'note';
  if (item.type === 'wifi') return 'wifi';
  if (item.type === 'card') return 'card';
  if (item.type === 'login') return 'login';
  return 'custom';
}

export const CredentialFormView: React.FC<CredentialFormViewProps> = ({
  initialItem,
  prefilledPassword,
  defaultCategory = 'email',
  collections,
  breadcrumbSection,
  onCancel,
  onSave,
}) => {
  const [activeTab, setActiveTab] = useState<FormTab>(() =>
    tabFromItem(initialItem, defaultCategory)
  );
  const [customSubtype, setCustomSubtype] = useState<CredentialType>('financial');
  const [category, setCategory] = useState<BuiltInCategory>(
    initialItem?.category ?? defaultCategory
  );
  const [collectionId, setCollectionId] = useState<string>(initialItem?.collectionId ?? '');
  const [title, setTitle] = useState(initialItem?.title ?? '');
  const [accountName, setAccountName] = useState(initialItem?.accountName ?? 'Development');
  const [username, setUsername] = useState(initialItem?.username ?? '');
  const [email, setEmail] = useState(initialItem?.email ?? '');
  const [password, setPassword] = useState(
    initialItem?.password ?? prefilledPassword ?? ''
  );
  const [websiteUrl, setWebsiteUrl] = useState(initialItem?.websiteUrl ?? '');
  const [notes, setNotes] = useState(initialItem?.notes ?? '');
  const [customFields, setCustomFields] = useState<CustomField[]>(
    initialItem?.customFields ?? []
  );

  // API key / developer
  const [apiKey, setApiKey] = useState(initialItem?.apiKey ?? '');
  const [showApiKey, setShowApiKey] = useState(false);
  const [copiedApiKey, setCopiedApiKey] = useState(false);
  const [accessToken, setAccessToken] = useState(initialItem?.accessToken ?? '');
  const [databaseUri, setDatabaseUri] = useState(initialItem?.databaseUri ?? '');

  // Wi-Fi
  const [wifiSsid, setWifiSsid] = useState(initialItem?.wifiSsid ?? '');
  const [wifiSecurity, setWifiSecurity] = useState<'WPA3' | 'WPA2' | 'WEP' | 'Open'>(
    initialItem?.wifiSecurity ?? 'WPA3'
  );

  // Card
  const [cardholderName, setCardholderName] = useState(initialItem?.cardholderName ?? '');
  const [cardNumber, setCardNumber] = useState(initialItem?.cardNumber ?? '');
  const [expirationDate, setExpirationDate] = useState(initialItem?.expirationDate ?? '');
  const [cardBrand, setCardBrand] = useState(initialItem?.cardBrand ?? '');

  // Custom subtype fields
  const [bankName, setBankName] = useState(initialItem?.bankName ?? '');
  const [accountNumber, setAccountNumber] = useState(initialItem?.accountNumber ?? '');
  const [institution, setInstitution] = useState(initialItem?.institution ?? '');
  const [studentId, setStudentId] = useState(initialItem?.studentId ?? '');
  const [gamingPlatform, setGamingPlatform] = useState(initialItem?.gamingPlatform ?? '');
  const [gamertag, setGamertag] = useState(initialItem?.gamertag ?? '');
  const [fullName, setFullName] = useState(initialItem?.fullName ?? '');
  const [phone, setPhone] = useState(initialItem?.phone ?? '');
  const [licenseKey, setLicenseKey] = useState(initialItem?.licenseKey ?? '');

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialItem && initialItem.type !== 'login' && initialItem.type !== 'developer' && initialItem.type !== 'note' && initialItem.type !== 'wifi' && initialItem.type !== 'card') {
      setCustomSubtype(initialItem.type);
    }
  }, [initialItem]);

  const selectTab = (tab: FormTab) => {
    setActiveTab(tab);
    setError(null);
    if (!initialItem) {
      if (tab === 'login') setCategory('email');
      else if (tab === 'api_key') setCategory('api_keys');
      else if (tab === 'note') setCategory('notes');
      else if (tab === 'wifi') setCategory('wifi');
      else if (tab === 'card') setCategory('cards');
      else {
        const sub = CUSTOM_SUBTYPES.find((s) => s.value === customSubtype);
        if (sub) setCategory(sub.defaultCat);
      }
    }
  };

  const resolvedType: CredentialType =
    activeTab === 'api_key'
      ? 'developer'
      : activeTab === 'note'
        ? 'note'
        : activeTab === 'wifi'
          ? 'wifi'
          : activeTab === 'card'
            ? 'card'
            : activeTab === 'custom'
              ? customSubtype
              : 'login';

  const handleCopyInlineKey = async () => {
    if (!apiKey) return;
    try {
      await navigator.clipboard?.writeText(apiKey);
      setCopiedApiKey(true);
      window.setTimeout(() => setCopiedApiKey(false), 1400);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Split identifier gracefully if login usernameOrEmail entered
    const isEmailInput = username.includes('@') && !email;

    const parsed = vaultItemInputSchema.safeParse({
      title,
      type: resolvedType,
      category,
      collectionId: collectionId || null,
      accountName,
      username: isEmailInput ? '' : username,
      email: isEmailInput ? username : email,
      password,
      websiteUrl,
      notes,
      tags: [],
      customFields,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please enter a valid title.');
      return;
    }

    setSaving(true);
    try {
      const now = new Date().toISOString();
      const passwordChanged = !initialItem || initialItem.password !== password;

      const saved: VaultItem = {
        id: initialItem?.id ?? globalThis.crypto.randomUUID(),
        type: resolvedType,
        category,
        collectionId: collectionId || null,
        title: parsed.data.title,
        accountName: accountName.trim(),
        username: (isEmailInput ? '' : username).trim(),
        email: (isEmailInput ? username : email).trim(),
        password,
        websiteUrl: websiteUrl.trim(),
        notes,
        tags: initialItem?.tags ?? [],
        customFields: customFields.filter((f) => f.label.trim() || f.value.trim()),
        bankName: bankName.trim() || undefined,
        accountNumber: accountNumber.trim() || undefined,
        cardholderName: cardholderName.trim() || undefined,
        cardNumber: cardNumber.trim() || undefined,
        expirationDate: expirationDate.trim() || undefined,
        cardBrand: cardBrand.trim() || undefined,
        apiKey: apiKey.trim() || undefined,
        accessToken: accessToken.trim() || undefined,
        databaseUri: databaseUri.trim() || undefined,
        wifiSsid: wifiSsid.trim() || undefined,
        wifiSecurity: resolvedType === 'wifi' ? wifiSecurity : undefined,
        licenseKey: licenseKey.trim() || undefined,
        institution: institution.trim() || undefined,
        studentId: studentId.trim() || undefined,
        gamingPlatform: gamingPlatform.trim() || undefined,
        gamertag: gamertag.trim() || undefined,
        fullName: fullName.trim() || undefined,
        phone: phone.trim() || undefined,
        favorite: initialItem?.favorite ?? false,
        trashedAt: initialItem?.trashedAt ?? null,
        createdAt: initialItem?.createdAt ?? now,
        updatedAt: now,
        passwordUpdatedAt: passwordChanged ? now : initialItem.passwordUpdatedAt,
        revision: initialItem?.revision ?? 1,
      };

      await onSave(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to encrypt and save entry.');
      setSaving(false);
    }
  };

  const underlineField =
    'w-full bg-transparent border-b border-[#171D30]/20 pb-2 pt-1.5 text-sm text-[#171D30] placeholder:text-[#5E657A]/60 focus:border-[#304DA8] focus:outline-none transition-colors';
  const labelClass = 'block text-[11px] font-medium text-[#5E657A]';

  const headingText = initialItem
    ? `Edit ${initialItem.title}.`
    : activeTab === 'api_key'
      ? 'Create an API key.'
      : activeTab === 'note'
        ? 'Create a secure note.'
        : activeTab === 'wifi'
          ? 'Save a Wi-Fi network.'
          : activeTab === 'card'
            ? 'Save a card.'
            : activeTab === 'custom'
              ? 'Create a custom entry.'
              : 'Create a login.';

  return (
    <div className="h-full overflow-y-auto bg-[#FFFFFF] px-6 py-7 sm:px-12">
      <div className="mx-auto max-w-2xl space-y-7">
        {/* Breadcrumb */}
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-xs text-[#5E657A] hover:text-[#171D30] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {breadcrumbSection} / {initialItem ? 'Edit item' : 'New item'}
          </span>
        </button>

        {/* Heading */}
        <div className="space-y-4">
          <h1 className="font-serif text-4xl sm:text-[2.7rem] leading-tight text-[#171D30]">
            {headingText}
          </h1>

          {/* Horizontal underline tabs */}
          <div className="flex flex-wrap items-center gap-6 border-b border-[#171D30]/12">
            {TABS.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectTab(t.id)}
                  className={`pb-2.5 text-xs transition-colors -mb-px cursor-pointer ${
                    active
                      ? 'border-b-2 border-[#18213B] font-medium text-[#171D30]'
                      : 'text-[#5E657A] hover:text-[#171D30]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="border-l-2 border-[#B94A48] pl-3 py-1 text-xs text-[#B94A48]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Login Form (Slide 09) */}
          {activeTab === 'login' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
                <div>
                  <label htmlFor="form-title" className={labelClass}>
                    Account name
                  </label>
                  <input
                    id="form-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="GitHub"
                    className={underlineField}
                  />
                </div>
                <div>
                  <label htmlFor="form-website" className={labelClass}>
                    Website
                  </label>
                  <input
                    id="form-website"
                    type="text"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="github.com"
                    className={underlineField}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
                <div>
                  <label htmlFor="form-username" className={labelClass}>
                    Username or email
                  </label>
                  <input
                    id="form-username"
                    type="text"
                    value={username || email}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setEmail('');
                    }}
                    placeholder="demo@example.com"
                    className={`${underlineField} font-mono text-[13px]`}
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="form-password" className={labelClass}>
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setPassword(generateSecret(DEFAULT_GENERATOR_OPTIONS))}
                      className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#304DA8] hover:underline cursor-pointer"
                    >
                      <span>Generate</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                  <input
                    id="form-password"
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••••••"
                    className={`${underlineField} font-mono text-[13px]`}
                  />
                </div>
              </div>
            </>
          )}

          {/* API Key Form (Slide 10) */}
          {activeTab === 'api_key' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
                <div>
                  <label htmlFor="api-service" className={labelClass}>
                    Service name
                  </label>
                  <input
                    id="api-service"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Cloud project"
                    className={underlineField}
                  />
                </div>
                <div>
                  <label htmlFor="api-env" className={labelClass}>
                    Environment
                  </label>
                  <select
                    id="api-env"
                    value={accountName || 'Development'}
                    onChange={(e) => setAccountName(e.target.value)}
                    className={`${underlineField} cursor-pointer`}
                  >
                    <option value="Development">Development</option>
                    <option value="Staging">Staging</option>
                    <option value="Production">Production</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="api-key-val" className={labelClass}>
                    API key
                  </label>
                  <div className="flex items-center gap-2 text-[11px] font-medium text-[#304DA8]">
                    <button
                      type="button"
                      onClick={() => setShowApiKey((v) => !v)}
                      className="hover:underline cursor-pointer"
                    >
                      {showApiKey ? 'Hide' : 'Show'}
                    </button>
                    <span className="text-[#5E657A]">·</span>
                    <button
                      type="button"
                      onClick={handleCopyInlineKey}
                      className="hover:underline cursor-pointer"
                    >
                      {copiedApiKey ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
                <input
                  id="api-key-val"
                  type={showApiKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="••••••••••••••••••••••••••••••••"
                  className={`${underlineField} font-mono text-[13px]`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
                <div>
                  <label htmlFor="api-token" className={labelClass}>
                    Access token (optional)
                  </label>
                  <input
                    id="api-token"
                    type="text"
                    value={accessToken}
                    onChange={(e) => setAccessToken(e.target.value)}
                    className={`${underlineField} font-mono text-[13px]`}
                  />
                </div>
                <div>
                  <label htmlFor="api-db" className={labelClass}>
                    Database URI (optional)
                  </label>
                  <input
                    id="api-db"
                    type="text"
                    value={databaseUri}
                    onChange={(e) => setDatabaseUri(e.target.value)}
                    className={`${underlineField} font-mono text-[13px]`}
                  />
                </div>
              </div>
            </>
          )}

          {/* Secure Note */}
          {activeTab === 'note' && (
            <div>
              <label htmlFor="note-title" className={labelClass}>
                Title
              </label>
              <input
                id="note-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Safe deposit box or recovery note"
                className={underlineField}
              />
            </div>
          )}

          {/* Wi-Fi */}
          {activeTab === 'wifi' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
              <div>
                <label htmlFor="wifi-title" className={labelClass}>
                  Network label
                </label>
                <input
                  id="wifi-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Home Wi-Fi"
                  className={underlineField}
                />
              </div>
              <div>
                <label htmlFor="wifi-ssid" className={labelClass}>
                  Network name (SSID)
                </label>
                <input
                  id="wifi-ssid"
                  type="text"
                  value={wifiSsid}
                  onChange={(e) => setWifiSsid(e.target.value)}
                  placeholder="Studio network"
                  className={`${underlineField} font-mono text-[13px]`}
                />
              </div>
              <div>
                <label htmlFor="wifi-pass" className={labelClass}>
                  Wi-Fi password
                </label>
                <input
                  id="wifi-pass"
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${underlineField} font-mono text-[13px]`}
                />
              </div>
              <div>
                <label htmlFor="wifi-sec" className={labelClass}>
                  Security
                </label>
                <select
                  id="wifi-sec"
                  value={wifiSecurity}
                  onChange={(e) =>
                    setWifiSecurity(e.target.value as 'WPA3' | 'WPA2' | 'WEP' | 'Open')
                  }
                  className={`${underlineField} cursor-pointer`}
                >
                  <option value="WPA3">WPA3</option>
                  <option value="WPA2">WPA2</option>
                  <option value="WEP">WEP</option>
                  <option value="Open">Open</option>
                </select>
              </div>
            </div>
          )}

          {/* Card (No CVV stored) */}
          {activeTab === 'card' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
                <div>
                  <label htmlFor="card-title" className={labelClass}>
                    Card label
                  </label>
                  <input
                    id="card-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Personal Debit Card"
                    className={underlineField}
                  />
                </div>
                <div>
                  <label htmlFor="card-holder" className={labelClass}>
                    Cardholder name
                  </label>
                  <input
                    id="card-holder"
                    type="text"
                    value={cardholderName}
                    onChange={(e) => setCardholderName(e.target.value)}
                    className={underlineField}
                  />
                </div>
                <div>
                  <label htmlFor="card-num" className={labelClass}>
                    Card number (CVV is never stored)
                  </label>
                  <input
                    id="card-num"
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className={`${underlineField} font-mono text-[13px]`}
                  />
                </div>
                <div>
                  <label htmlFor="card-exp" className={labelClass}>
                    Expiration (MM/YY) & network
                  </label>
                  <div className="grid grid-cols-2 gap-4">
                    <input
                      id="card-exp"
                      type="text"
                      placeholder="09/29"
                      value={expirationDate}
                      onChange={(e) => setExpirationDate(e.target.value)}
                      className={`${underlineField} font-mono text-[13px]`}
                    />
                    <input
                      type="text"
                      placeholder="Visa"
                      value={cardBrand}
                      onChange={(e) => setCardBrand(e.target.value)}
                      aria-label="Card network"
                      className={underlineField}
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Custom / Specialized Types */}
          {activeTab === 'custom' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
              <div>
                <label htmlFor="custom-sub" className={labelClass}>
                  Record type
                </label>
                <select
                  id="custom-sub"
                  value={customSubtype}
                  onChange={(e) => {
                    const next = e.target.value as CredentialType;
                    setCustomSubtype(next);
                    const found = CUSTOM_SUBTYPES.find((s) => s.value === next);
                    if (found && !initialItem) setCategory(found.defaultCat);
                  }}
                  className={`${underlineField} cursor-pointer`}
                >
                  {CUSTOM_SUBTYPES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="custom-title" className={labelClass}>
                  Account name
                </label>
                <input
                  id="custom-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={underlineField}
                />
              </div>

              {customSubtype === 'financial' && (
                <>
                  <div>
                    <label className={labelClass}>Bank name</label>
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className={underlineField}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Account number</label>
                    <input
                      type="text"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      className={`${underlineField} font-mono`}
                    />
                  </div>
                </>
              )}

              {customSubtype === 'college' && (
                <>
                  <div>
                    <label className={labelClass}>Institution</label>
                    <input
                      type="text"
                      value={institution}
                      onChange={(e) => setInstitution(e.target.value)}
                      className={underlineField}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Student ID</label>
                    <input
                      type="text"
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      className={`${underlineField} font-mono`}
                    />
                  </div>
                </>
              )}

              {customSubtype === 'gaming' && (
                <>
                  <div>
                    <label className={labelClass}>Platform</label>
                    <input
                      type="text"
                      value={gamingPlatform}
                      onChange={(e) => setGamingPlatform(e.target.value)}
                      className={underlineField}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Gamertag</label>
                    <input
                      type="text"
                      value={gamertag}
                      onChange={(e) => setGamertag(e.target.value)}
                      className={`${underlineField} font-mono`}
                    />
                  </div>
                </>
              )}

              {customSubtype === 'personal' && (
                <>
                  <div>
                    <label className={labelClass}>Full name</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className={underlineField}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Phone</label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className={`${underlineField} font-mono`}
                    />
                  </div>
                </>
              )}

              {customSubtype === 'license' && (
                <div className="sm:col-span-2">
                  <label className={labelClass}>License key</label>
                  <input
                    type="text"
                    value={licenseKey}
                    onChange={(e) => setLicenseKey(e.target.value)}
                    className={`${underlineField} font-mono`}
                  />
                </div>
              )}

              <div>
                <label className={labelClass}>Username or email</label>
                <input
                  type="text"
                  value={username || email}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setEmail('');
                  }}
                  className={underlineField}
                />
              </div>
              <div>
                <label className={labelClass}>Password</label>
                <input
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${underlineField} font-mono`}
                />
              </div>
            </div>
          )}

          {/* Collection + Notes Row (Slides 9 & 10 bottom fields) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
            <div>
              <label htmlFor="form-collection" className={labelClass}>
                Collection
              </label>
              {collections.length > 0 ? (
                <select
                  id="form-collection"
                  value={collectionId}
                  onChange={(e) => setCollectionId(e.target.value)}
                  className={`${underlineField} cursor-pointer`}
                >
                  <option value="">{CATEGORY_LABELS[category]}</option>
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  id="form-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BuiltInCategory)}
                  className={`${underlineField} cursor-pointer`}
                >
                  {Object.entries(CATEGORY_LABELS).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label htmlFor="form-notes" className={labelClass}>
                Notes
              </label>
              <input
                id="form-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add a private note..."
                className={underlineField}
              />
            </div>
          </div>

          {/* Custom fields */}
          {customFields.length > 0 && (
            <div className="space-y-3 pt-2">
              {customFields.map((field, idx) => (
                <div key={field.id} className="grid grid-cols-12 gap-3 items-end">
                  <input
                    type="text"
                    placeholder="Field label"
                    value={field.label}
                    onChange={(e) =>
                      setCustomFields((prev) =>
                        prev.map((f, i) => (i === idx ? { ...f, label: e.target.value } : f))
                      )
                    }
                    className={`col-span-4 ${underlineField}`}
                  />
                  <input
                    type="text"
                    placeholder="Value"
                    value={field.value}
                    onChange={(e) =>
                      setCustomFields((prev) =>
                        prev.map((f, i) => (i === idx ? { ...f, value: e.target.value } : f))
                      )
                    }
                    className={`col-span-5 ${underlineField} font-mono text-xs`}
                  />
                  <label className="col-span-2 flex items-center gap-1.5 text-[11px] text-[#5E657A] pb-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={field.sensitive}
                      onChange={(e) =>
                        setCustomFields((prev) =>
                          prev.map((f, i) =>
                            i === idx ? { ...f, sensitive: e.target.checked } : f
                          )
                        )
                      }
                      className="accent-[#304DA8]"
                    />
                    <span>Mask</span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomFields((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove custom field"
                    className="col-span-1 pb-2 text-[#5E657A] hover:text-[#B94A48] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#171D30]/10 pt-5">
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
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#304DA8] hover:underline cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add a custom field</span>
            </button>

            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={onCancel}
                className="text-xs font-medium text-[#5E657A] hover:text-[#171D30] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#18213B] px-5 py-2.5 text-xs font-medium text-[#F6F7FA] hover:bg-[#304DA8] transition-colors disabled:opacity-60 cursor-pointer"
              >
                <span>
                  {saving
                    ? 'Encrypting...'
                    : initialItem
                      ? 'Save changes'
                      : activeTab === 'api_key'
                        ? 'Save key'
                        : 'Save to vault'}
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
