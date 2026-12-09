import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, ArrowUpRight, ImagePlus, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import type {
  BuiltInCategory,
  CredentialType,
  CustomCollection,
  CustomField,
  VaultItem,
} from '../../types/vault';
import type { BrandCategory, BrandEntry } from '../../lib/brands/brandTypes';
import { BRAND_CATALOG, BRAND_CATEGORIES, getBrandById } from '../../lib/brands/brandCatalog';
import {
  isAmbiguousQuery,
  resolveItemBrand,
  searchBrands,
} from '../../lib/brands/brandSearch';
import { processCustomLogoFile } from '../../lib/brands/customLogoUpload';
import { DEFAULT_GENERATOR_OPTIONS, generateSecret } from '../../lib/crypto/passwordGenerator';
import { vaultItemInputSchema } from '../../lib/security/validation';
import { buildUpdatedPasswordHistory } from '../../lib/vault/passwordHistory';
import { BrandLogoMark, ServiceIcon } from '../branding/LokLogo';
import { CATEGORY_LABELS } from './VaultSidebar';

type FormTab = 'login' | 'api_key' | 'note' | 'wifi' | 'card' | 'custom';

interface CredentialFormViewProps {
  initialItem: VaultItem | null;
  prefilledPassword?: string;
  defaultCategory?: BuiltInCategory;
  collections: CustomCollection[];
  breadcrumbSection: string;
  passwordHistoryEnabled?: boolean;
  passwordHistoryLimit?: number;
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
  passwordHistoryEnabled = true,
  passwordHistoryLimit = 5,
  onCancel,
  onSave,
}) => {
  const reduce = useReducedMotion();
  const [activeTab, setActiveTab] = useState<FormTab>(() =>
    tabFromItem(initialItem, defaultCategory)
  );
  const [customSubtype, setCustomSubtype] = useState<CredentialType>('financial');
  const [category, setCategory] = useState<BuiltInCategory>(
    initialItem?.category ?? defaultCategory
  );
  const [collectionId, setCollectionId] = useState<string>(initialItem?.collectionId ?? '');
  const [title, setTitle] = useState(initialItem?.title ?? '');
  const [brandId, setBrandId] = useState<string | undefined>(() => {
    if (initialItem?.brandId) return initialItem.brandId;
    if (initialItem) {
      return resolveItemBrand(undefined, initialItem.title, initialItem.websiteUrl)?.id;
    }
    return undefined;
  });
  const [customLogoDataUrl, setCustomLogoDataUrl] = useState<string | undefined>(
    initialItem?.customLogoDataUrl
  );
  const [accountName, setAccountName] = useState(initialItem?.accountName ?? 'Development');
  const [username, setUsername] = useState(initialItem?.username ?? '');
  const [email, setEmail] = useState(initialItem?.email ?? '');
  const [password, setPassword] = useState(
    initialItem?.password ?? prefilledPassword ?? ''
  );
  const [showLoginPassword, setShowLoginPassword] = useState(true);
  const [websiteUrl, setWebsiteUrl] = useState(initialItem?.websiteUrl ?? '');
  const [autoFilledDomain, setAutoFilledDomain] = useState<string | null>(null);
  const [notes, setNotes] = useState(initialItem?.notes ?? '');
  const [customFields, setCustomFields] = useState<CustomField[]>(
    initialItem?.customFields ?? []
  );

  // Brand autocomplete & catalog browser state (100% local, zero external requests)
  const [titleFocused, setTitleFocused] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogFilter, setCatalogFilter] = useState('');
  const [catalogCategory, setCatalogCategory] = useState<'All' | BrandCategory>('All');
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    if (
      initialItem &&
      initialItem.type !== 'login' &&
      initialItem.type !== 'developer' &&
      initialItem.type !== 'note' &&
      initialItem.type !== 'wifi' &&
      initialItem.type !== 'card'
    ) {
      setCustomSubtype(initialItem.type);
    }
  }, [initialItem]);

  const activeBrand = useMemo(() => getBrandById(brandId), [brandId]);

  const resolvedDisplayBrand = useMemo(
    () =>
      customLogoDataUrl
        ? undefined
        : (activeBrand ?? resolveItemBrand(undefined, title, websiteUrl)),
    [customLogoDataUrl, activeBrand, title, websiteUrl]
  );

  const brandMatches = useMemo(() => {
    if (!title.trim() || activeTab === 'note' || activeTab === 'wifi') return [];
    return searchBrands(title, 8);
  }, [title, activeTab]);

  const ambiguousQuery = useMemo(
    () => isAmbiguousQuery(title, brandMatches),
    [title, brandMatches]
  );

  const showSuggestions =
    titleFocused &&
    brandMatches.length > 0 &&
    !customLogoDataUrl &&
    (ambiguousQuery || activeBrand?.displayName.toLowerCase() !== title.trim().toLowerCase());

  useEffect(() => {
    setHighlightedIdx(0);
  }, [title]);

  const catalogList = useMemo(() => {
    const q = catalogFilter.trim();
    if (q) {
      const results = searchBrands(q, 120).map((m) => m.brand);
      return catalogCategory === 'All'
        ? results
        : results.filter((b) => b.category === catalogCategory);
    }
    if (catalogCategory !== 'All') {
      return BRAND_CATALOG.filter((b) => b.category === catalogCategory);
    }
    return BRAND_CATALOG.slice(0, 96);
  }, [catalogFilter, catalogCategory]);

  const applyBrandSelection = (brand: BrandEntry, updateTitle = true) => {
    setBrandId(brand.id);
    setCustomLogoDataUrl(undefined);
    if (updateTitle) {
      setTitle(brand.displayName);
    }
    if (
      activeTab === 'login' &&
      (!websiteUrl.trim() || (autoFilledDomain && websiteUrl.trim() === autoFilledDomain))
    ) {
      setWebsiteUrl(brand.primaryDomain);
      setAutoFilledDomain(brand.primaryDomain);
    }
    if (!initialItem && activeTab === 'login') {
      setCategory(brand.vaultCategory);
    }
    if (activeTab === 'custom' && customSubtype === 'financial' && !bankName.trim()) {
      setBankName(brand.displayName);
    }
    setTitleFocused(false);
    setCatalogOpen(false);
  };

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    // If user clears or diverges significantly from an explicit selection, allow fresh disambiguation
    if (activeBrand && !nextTitle.trim()) {
      setBrandId(undefined);
      if (autoFilledDomain && websiteUrl.trim() === autoFilledDomain) {
        setWebsiteUrl('');
        setAutoFilledDomain(null);
      }
    } else if (
      activeBrand &&
      nextTitle.trim().toLowerCase() !== activeBrand.displayName.toLowerCase() &&
      !activeBrand.aliases.some((a) => a.toLowerCase() === nextTitle.trim().toLowerCase())
    ) {
      if (autoFilledDomain && websiteUrl.trim() === autoFilledDomain) {
        setWebsiteUrl('');
        setAutoFilledDomain(null);
      }
      // Auto-resolve only if exact and non-ambiguous; otherwise invite explicit choice
      const results = searchBrands(nextTitle, 3);
      if (
        results.length === 1 &&
        results[0].matchType === 'exact_name' &&
        !isAmbiguousQuery(nextTitle, results)
      ) {
        setBrandId(results[0].brand.id);
      } else {
        setBrandId(undefined);
      }
    } else if (!brandId && nextTitle.trim().length >= 3) {
      const results = searchBrands(nextTitle, 3);
      if (
        results.length > 0 &&
        (results[0].matchType === 'exact_name' || results[0].matchType === 'exact_alias') &&
        !isAmbiguousQuery(nextTitle, results)
      ) {
        setBrandId(results[0].brand.id);
      }
    }
  };

  const handleWebsiteChange = (nextUrl: string) => {
    setWebsiteUrl(nextUrl);
    if (!brandId && !customLogoDataUrl && nextUrl.trim().length >= 4) {
      const domainMatch = resolveItemBrand(undefined, title, nextUrl);
      if (domainMatch) {
        setBrandId(domainMatch.id);
      }
    }
  };

  const handleCustomLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await processCustomLogoFile(file);
      setCustomLogoDataUrl(dataUrl);
      setBrandId(undefined);
      setCatalogOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % brandMatches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev - 1 + brandMatches.length) % brandMatches.length);
    } else if (e.key === 'Enter' && brandMatches[highlightedIdx]) {
      e.preventDefault();
      applyBrandSelection(brandMatches[highlightedIdx].brand, true);
    } else if (e.key === 'Escape') {
      setTitleFocused(false);
    }
  };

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

    const isEmailInput = username.includes('@') && !email;

    const parsed = vaultItemInputSchema.safeParse({
      title,
      type: resolvedType,
      category,
      collectionId: collectionId || null,
      brandId: brandId || undefined,
      customLogoDataUrl: customLogoDataUrl || undefined,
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
      const passwordHistory = buildUpdatedPasswordHistory({
        previousPassword: initialItem?.password,
        nextPassword: password,
        existingHistory: initialItem?.passwordHistory,
        enabled: passwordHistoryEnabled,
        limit: passwordHistoryLimit,
        changedAtIso: now,
      });

      const saved: VaultItem = {
        id: initialItem?.id ?? globalThis.crypto.randomUUID(),
        type: resolvedType,
        category,
        collectionId: collectionId || null,
        brandId: parsed.data.brandId,
        customLogoDataUrl: parsed.data.customLogoDataUrl,
        title: parsed.data.title,
        accountName: accountName.trim(),
        username: (isEmailInput ? '' : username).trim(),
        email: (isEmailInput ? username : email).trim(),
        password,
        passwordHistory,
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
    'w-full bg-transparent border-b border-[#171D30]/20 dark:border-white/20 pb-2 pt-1.5 text-sm text-[#171D30] dark:text-[#F4F4F5] placeholder:text-[#5E657A]/60 focus:border-[#304DA8] focus:outline-none transition-colors';
  const labelClass = 'block text-[11px] font-medium text-[#5E657A] dark:text-[#A1A1AA]';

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

  const renderBrandDropdown = () => (
    <AnimatePresence>
      {showSuggestions && (
        <motion.div
          role="listbox"
          aria-label="Matching services"
          initial={reduce ? false : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? undefined : { opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="absolute left-0 right-0 top-full z-30 mt-1 rounded-lg border border-[#171D30]/14 bg-[#FFFFFF] dark:bg-[#121214] shadow-lg overflow-hidden"
        >
          {ambiguousQuery && (
            <div className="border-b border-[#171D30]/10 dark:border-white/12 bg-[#F6F7FA] dark:bg-[#060606] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-[#5E657A] dark:text-[#A1A1AA]">
              Multiple matching services — choose one
            </div>
          )}
          <div className="max-h-64 overflow-y-auto divide-y divide-[#171D30]/8 dark:divide-white/10">
            {brandMatches.map((match, idx) => {
              const selected = idx === highlightedIdx;
              return (
                <button
                  key={match.brand.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applyBrandSelection(match.brand, true);
                  }}
                  onMouseEnter={() => setHighlightedIdx(idx)}
                  className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors cursor-pointer ${
                    selected ? 'bg-[#DEE3FF]/65' : 'hover:bg-[#F6F7FA] dark:hover:bg-white/8'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BrandLogoMark brand={match.brand} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#171D30] dark:text-[#F4F4F5] truncate">
                        {match.brand.displayName}
                      </div>
                      <div className="text-[11px] font-mono text-[#5E657A] dark:text-[#A1A1AA] truncate">
                        {match.brand.primaryDomain}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 text-[10px] text-[#5E657A] dark:text-[#A1A1AA]">
                    {match.brand.category}
                  </span>
                </button>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  const logoHeaderKey = customLogoDataUrl
    ? `custom:${customLogoDataUrl.slice(-16)}`
    : brandId
      ? `brand:${brandId}`
      : `monogram:${title.slice(0, 2).toUpperCase() || category}`;

  return (
    <div className="h-full overflow-y-auto bg-[#FFFFFF] dark:bg-[#121214] px-6 py-7 sm:px-12">
      <div className="mx-auto max-w-2xl space-y-7">
        {/* Breadcrumb */}
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-xs text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#171D30] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {breadcrumbSection} / {initialItem ? 'Edit item' : 'New item'}
          </span>
        </button>

        {/* Editorial Header with Live Animated Recognized Service Mark */}
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={logoHeaderKey}
                  initial={reduce ? false : { opacity: 0, scale: 0.86 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduce ? undefined : { opacity: 0, scale: 0.88 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="shrink-0"
                >
                  <ServiceIcon
                    title={title || 'LOK'}
                    category={category}
                    brandId={brandId}
                    websiteUrl={websiteUrl}
                    customLogoDataUrl={customLogoDataUrl}
                    size="lg"
                  />
                </motion.div>
              </AnimatePresence>

              <div className="min-w-0">
                <h1 className="font-serif text-3xl sm:text-[2.55rem] leading-[1.06] text-[#171D30] dark:text-[#F4F4F5] truncate">
                  {headingText}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5E657A] dark:text-[#A1A1AA]">
                  <span>
                    {customLogoDataUrl
                      ? 'Custom uploaded logo · Encrypted locally'
                      : activeBrand
                        ? `Verified brand logo · ${activeBrand.displayName} · ${activeBrand.primaryDomain}`
                        : resolvedDisplayBrand
                          ? `Auto-matched logo · ${resolvedDisplayBrand.displayName} · ${resolvedDisplayBrand.primaryDomain}`
                          : 'Neutral fallback monogram · Offline'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => setCatalogOpen((v) => !v)}
                    className="text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
                  >
                    {catalogOpen ? 'Close catalog' : `Browse brands (${BRAND_CATALOG.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
                  >
                    <ImagePlus className="h-3 w-3" aria-hidden="true" />
                    <span>Upload logo</span>
                  </button>
                  {(brandId || customLogoDataUrl) && (
                    <button
                      type="button"
                      onClick={() => {
                        setBrandId(undefined);
                        setCustomLogoDataUrl(undefined);
                      }}
                      className="inline-flex items-center gap-1 text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#171D30] dark:hover:text-[#F4F4F5] cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>Use monogram</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleCustomLogoUpload}
              className="hidden"
              aria-label="Upload custom PNG, JPEG, or WebP logo"
            />
          </div>

          {/* Inline Browse Catalog Popover (zero external calls) */}
          <AnimatePresence>
            {catalogOpen && (
              <motion.div
                initial={reduce ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={reduce ? undefined : { opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden border-t border-b border-[#171D30]/12 dark:border-white/14 py-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="text"
                    value={catalogFilter}
                    onChange={(e) => setCatalogFilter(e.target.value)}
                    placeholder="Filter verified services (Gemini, ChatGPT, SBI, HDFC, GitHub...)"
                    className="flex-1 min-w-[200px] bg-transparent border-b border-[#171D30]/18 pb-1.5 text-xs text-[#171D30] dark:text-[#F4F4F5] placeholder:text-[#5E657A]/70 focus:border-[#304DA8] focus:outline-none"
                  />
                  <select
                    aria-label="Filter by brand category"
                    value={catalogCategory}
                    onChange={(e) => setCatalogCategory(e.target.value as 'All' | BrandCategory)}
                    className="bg-transparent border-b border-[#171D30]/18 pb-1.5 text-xs text-[#171D30] dark:text-[#F4F4F5] focus:outline-none cursor-pointer"
                  >
                    <option value="All">All categories ({BRAND_CATALOG.length})</option>
                    {BRAND_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setCatalogOpen(false)}
                    aria-label="Close brand catalog"
                    className="text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#171D30] dark:hover:text-[#F4F4F5] cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 max-h-60 overflow-y-auto pr-1">
                  {catalogList.map((brand) => (
                    <button
                      key={brand.id}
                      type="button"
                      onClick={() => applyBrandSelection(brand, !title.trim())}
                      className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                        brandId === brand.id
                          ? 'bg-[#DEE3FF]/75 dark:bg-[#1A2033] text-[#171D30] dark:text-[#F4F4F5] font-medium'
                          : 'hover:bg-[#F6F7FA] dark:hover:bg-white/8 text-[#171D30] dark:text-[#F4F4F5]'
                      }`}
                    >
                      <BrandLogoMark brand={brand} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate">{brand.displayName}</div>
                        <div className="text-[10px] font-mono text-[#5E657A] dark:text-[#A1A1AA] truncate">
                          {brand.primaryDomain}
                        </div>
                      </div>
                    </button>
                  ))}
                  {catalogList.length === 0 && (
                    <div className="col-span-full py-6 text-center text-xs text-[#5E657A] dark:text-[#A1A1AA]">
                      No verified brand matches "{catalogFilter}". Close catalog to use a neutral monogram or upload your own PNG/JPEG/WebP logo.
                    </div>
                  )}
                </div>
                {!catalogFilter.trim() && catalogCategory === 'All' && (
                  <p className="text-[10px] text-[#5E657A] dark:text-[#A1A1AA]">
                    Showing 96 of {BRAND_CATALOG.length} verified services — search or pick a category above to view all.
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Horizontal underline tabs */}
          <div className="flex flex-wrap items-center gap-6 border-b border-[#171D30]/12 dark:border-white/14">
            {TABS.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectTab(t.id)}
                  className={`pb-2.5 text-xs transition-colors -mb-px cursor-pointer ${
                    active
                      ? 'border-b-2 border-[#18213B] font-medium text-[#171D30] dark:text-[#F4F4F5]'
                      : 'text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#171D30] dark:hover:text-[#F4F4F5]'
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
                <div className="relative">
                  <label htmlFor="form-title" className={labelClass}>
                    Account name
                  </label>
                  <input
                    id="form-title"
                    type="text"
                    required
                    autoComplete="off"
                    value={title}
                    onFocus={() => setTitleFocused(true)}
                    onBlur={() => window.setTimeout(() => setTitleFocused(false), 120)}
                    onKeyDown={handleTitleKeyDown}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="GitHub, SBI, Netflix..."
                    className={underlineField}
                  />
                  {renderBrandDropdown()}
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="form-website" className={labelClass}>
                      Website
                    </label>
                    {activeBrand && websiteUrl.trim() !== activeBrand.primaryDomain && (
                      <button
                        type="button"
                        onClick={() => {
                          setWebsiteUrl(activeBrand.primaryDomain);
                          setAutoFilledDomain(activeBrand.primaryDomain);
                        }}
                        className="text-[11px] font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
                      >
                        Use {activeBrand.primaryDomain}
                      </button>
                    )}
                  </div>
                  <input
                    id="form-website"
                    type="text"
                    value={websiteUrl}
                    onChange={(e) => handleWebsiteChange(e.target.value)}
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
                    <div className="flex items-center gap-2 text-[11px] font-medium text-[#304DA8] dark:text-[#8FA6FF]">
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((v) => !v)}
                        className="hover:underline cursor-pointer"
                      >
                        {showLoginPassword ? 'Hide' : 'Show'}
                      </button>
                      <span className="text-[#5E657A] dark:text-[#A1A1AA]" aria-hidden="true">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPassword(generateSecret(DEFAULT_GENERATOR_OPTIONS));
                          setShowLoginPassword(true);
                        }}
                        className="inline-flex items-center gap-0.5 hover:underline cursor-pointer"
                      >
                        <span>Generate</span>
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <input
                    id="form-password"
                    type={showLoginPassword ? 'text' : 'password'}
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
                <div className="relative">
                  <label htmlFor="api-service" className={labelClass}>
                    Service name
                  </label>
                  <input
                    id="api-service"
                    type="text"
                    required
                    autoComplete="off"
                    value={title}
                    onFocus={() => setTitleFocused(true)}
                    onBlur={() => window.setTimeout(() => setTitleFocused(false), 120)}
                    onKeyDown={handleTitleKeyDown}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="Supabase, OpenAI, Stripe..."
                    className={underlineField}
                  />
                  {renderBrandDropdown()}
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
                  <div className="flex items-center gap-2 text-[11px] font-medium text-[#304DA8] dark:text-[#8FA6FF]">
                    <button
                      type="button"
                      onClick={() => setShowApiKey((v) => !v)}
                      className="hover:underline cursor-pointer"
                    >
                      {showApiKey ? 'Hide' : 'Show'}
                    </button>
                    <span className="text-[#5E657A] dark:text-[#A1A1AA]">·</span>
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
                onChange={(e) => handleTitleChange(e.target.value)}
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
                  onChange={(e) => handleTitleChange(e.target.value)}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
              <div className="relative">
                <label htmlFor="card-title" className={labelClass}>
                  Card label
                </label>
                <input
                  id="card-title"
                  type="text"
                  required
                  autoComplete="off"
                  value={title}
                  onFocus={() => setTitleFocused(true)}
                  onBlur={() => window.setTimeout(() => setTitleFocused(false), 120)}
                  onKeyDown={handleTitleKeyDown}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="HDFC Millennia Debit Card"
                  className={underlineField}
                />
                {renderBrandDropdown()}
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
              <div className="relative">
                <label htmlFor="custom-title" className={labelClass}>
                  Account name
                </label>
                <input
                  id="custom-title"
                  type="text"
                  required
                  autoComplete="off"
                  value={title}
                  onFocus={() => setTitleFocused(true)}
                  onBlur={() => window.setTimeout(() => setTitleFocused(false), 120)}
                  onKeyDown={handleTitleKeyDown}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="State Bank of India, IRCTC, Steam..."
                  className={underlineField}
                />
                {renderBrandDropdown()}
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
                  <label className="col-span-2 flex items-center gap-1.5 text-[11px] text-[#5E657A] dark:text-[#A1A1AA] pb-2 cursor-pointer">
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
                    className="col-span-1 pb-2 text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#B94A48] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#171D30]/10 dark:border-white/12 pt-5">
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
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add a custom field</span>
            </button>

            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={onCancel}
                className="text-xs font-medium text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#171D30] dark:hover:text-[#F4F4F5] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#18213B] dark:bg-[#F4F4F5] px-5 py-2.5 text-xs font-medium text-[#F6F7FA] dark:text-[#060606] hover:bg-[#304DA8] dark:hover:bg-[#DEE3FF] transition-colors disabled:opacity-60 cursor-pointer"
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
