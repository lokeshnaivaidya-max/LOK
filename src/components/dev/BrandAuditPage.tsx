import React, { useMemo, useState } from 'react';
import { Moon, Search, Sun } from 'lucide-react';
import { BRAND_CATALOG, BRAND_CATEGORIES } from '../../lib/brands/brandCatalog';
import type { BrandCategory, BrandEntry } from '../../lib/brands/brandTypes';
import type { VaultItem } from '../../types/vault';
import { BrandLogoMark, LokBrandLogo, ServiceIcon } from '../branding/LokLogo';
import { CredentialFormView } from '../vault/CredentialFormView';
import { CredentialList, type ListSortMode } from '../vault/CredentialList';
import { CredentialDetail } from '../vault/CredentialDetail';

const SAMPLE_ITEMS: VaultItem[] = [
  {
    id: 'audit-gemini',
    type: 'login',
    category: 'personal',
    collectionId: null,
    brandId: 'google-gemini',
    title: 'Google Gemini',
    accountName: 'Personal',
    username: '',
    email: 'alex@gmail.com',
    password: 'Sample-Password-1',
    websiteUrl: 'https://gemini.google.com/app',
    notes: '',
    tags: [],
    customFields: [],
    favorite: true,
    trashedAt: null,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    passwordUpdatedAt: '2026-12-01T10:00:00Z',
    revision: 1,
  },
  {
    id: 'audit-chatgpt',
    type: 'login',
    category: 'personal',
    collectionId: null,
    brandId: 'chatgpt',
    title: 'ChatGPT Plus',
    accountName: 'Work',
    username: '',
    email: 'alex@studio.example',
    password: 'Sample-Password-2',
    websiteUrl: 'https://chatgpt.com/',
    notes: '',
    tags: [],
    customFields: [],
    favorite: false,
    trashedAt: null,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    passwordUpdatedAt: '2026-12-01T10:00:00Z',
    revision: 1,
  },
  {
    id: 'audit-openai',
    type: 'developer',
    category: 'api_keys',
    collectionId: null,
    brandId: 'openai',
    title: 'OpenAI Platform API',
    accountName: 'Production',
    username: '',
    email: '',
    password: '',
    apiKey: 'sk-sample-not-a-real-key',
    websiteUrl: 'https://platform.openai.com/',
    notes: '',
    tags: [],
    customFields: [],
    favorite: true,
    trashedAt: null,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    passwordUpdatedAt: '2026-12-01T10:00:00Z',
    revision: 1,
  },
  {
    id: 'audit-claude',
    type: 'login',
    category: 'personal',
    collectionId: null,
    brandId: 'claude',
    title: 'Claude',
    accountName: 'Pro',
    username: '',
    email: 'alex@studio.example',
    password: 'Sample-Password-3',
    websiteUrl: 'https://claude.ai/',
    notes: '',
    tags: [],
    customFields: [],
    favorite: false,
    trashedAt: null,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    passwordUpdatedAt: '2026-12-01T10:00:00Z',
    revision: 1,
  },
  {
    id: 'audit-anthropic',
    type: 'developer',
    category: 'api_keys',
    collectionId: null,
    brandId: 'anthropic',
    title: 'Anthropic Console',
    accountName: 'Staging',
    username: '',
    email: '',
    password: '',
    apiKey: 'ant-sample-not-a-real-key',
    websiteUrl: 'https://console.anthropic.com/',
    notes: '',
    tags: [],
    customFields: [],
    favorite: false,
    trashedAt: null,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    passwordUpdatedAt: '2026-12-01T10:00:00Z',
    revision: 1,
  },
  {
    id: 'audit-sbi',
    type: 'financial',
    category: 'banking',
    collectionId: null,
    brandId: 'sbi',
    title: 'State Bank of India',
    accountName: 'Savings',
    username: 'alex_sbi',
    email: '',
    password: 'Sample-Password-4',
    bankName: 'State Bank of India',
    websiteUrl: 'https://onlinesbi.sbi/',
    notes: '',
    tags: [],
    customFields: [],
    favorite: true,
    trashedAt: null,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    passwordUpdatedAt: '2026-12-01T10:00:00Z',
    revision: 1,
  },
  {
    id: 'audit-yono',
    type: 'financial',
    category: 'banking',
    collectionId: null,
    brandId: 'yono-sbi',
    title: 'YONO SBI',
    accountName: 'Mobile',
    username: 'alex_yono',
    email: '',
    password: 'Sample-Password-5',
    bankName: 'YONO SBI',
    websiteUrl: 'https://yonosbi.sbi/',
    notes: '',
    tags: [],
    customFields: [],
    favorite: false,
    trashedAt: null,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    passwordUpdatedAt: '2026-12-01T10:00:00Z',
    revision: 1,
  },
  {
    id: 'audit-hdfc',
    type: 'financial',
    category: 'banking',
    collectionId: null,
    brandId: 'hdfc-bank',
    title: 'HDFC Bank NetBanking',
    accountName: 'Salary',
    username: '99887766',
    email: '',
    password: 'Sample-Password-6',
    bankName: 'HDFC Bank',
    websiteUrl: 'https://netbanking.hdfcbank.com/',
    notes: '',
    tags: [],
    customFields: [],
    favorite: false,
    trashedAt: null,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    passwordUpdatedAt: '2026-12-01T10:00:00Z',
    revision: 1,
  },
  {
    id: 'audit-gmail',
    type: 'login',
    category: 'email',
    collectionId: null,
    title: 'Personal Mail',
    accountName: 'Primary',
    username: '',
    email: 'alex@gmail.com',
    password: 'Sample-Password-7',
    websiteUrl: 'https://mail.google.com/',
    notes: 'Auto-resolved via subdomain without stored brandId',
    tags: [],
    customFields: [],
    favorite: false,
    trashedAt: null,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    passwordUpdatedAt: '2026-12-01T10:00:00Z',
    revision: 1,
  },
  {
    id: 'audit-unknown',
    type: 'login',
    category: 'personal',
    collectionId: null,
    title: 'Neighborhood Fiber Admin',
    accountName: 'Home',
    username: 'admin',
    email: '',
    password: 'Sample-Password-8',
    websiteUrl: 'https://192.168.1.1/',
    notes: 'Unknown local service demonstrating clean monogram fallback',
    tags: [],
    customFields: [],
    favorite: false,
    trashedAt: null,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    passwordUpdatedAt: '2026-12-01T10:00:00Z',
    revision: 1,
  },
];

export const BrandAuditPage: React.FC = () => {
  const [tab, setTab] = useState<'sheet' | 'preview'>('sheet');
  const [surface, setSurface] = useState<'light' | 'dark'>('light');
  const [categoryFilter, setCategoryFilter] = useState<'All' | BrandCategory>('All');
  const [query, setQuery] = useState('');
  const [listItems, setListItems] = useState<VaultItem[]>(SAMPLE_ITEMS);
  const [selectedItem, setSelectedItem] = useState<VaultItem | null>(SAMPLE_ITEMS[0]);
  const [listSearch, setListSearch] = useState('');
  const [sortMode, setSortMode] = useState<ListSortMode>('az');
  const [showForm, setShowForm] = useState(false);

  const filteredBrands = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BRAND_CATALOG.filter((b) => {
      if (categoryFilter !== 'All' && b.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        b.displayName.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q) ||
        b.primaryDomain.toLowerCase().includes(q) ||
        b.aliases.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [categoryFilter, query]);

  const grouped = useMemo(() => {
    const map = new Map<BrandCategory, BrandEntry[]>();
    for (const b of filteredBrands) {
      const list = map.get(b.category) ?? [];
      list.push(b);
      map.set(b.category, list);
    }
    return BRAND_CATEGORIES.map((cat) => [cat, map.get(cat) ?? []] as const).filter(
      ([, list]) => list.length > 0
    );
  }, [filteredBrands]);

  const toggleSurface = () => {
    const next = surface === 'light' ? 'dark' : 'light';
    setSurface(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
  };

  return (
    <div
      className={`min-h-screen transition-colors ${
        surface === 'dark' ? 'dark bg-[#060606] text-[#F4F4F5]' : 'bg-[#F6F7FA] text-[#171D30]'
      }`}
    >
      {/* Top Dev Audit Bar */}
      <header className="sticky top-0 z-40 border-b border-[#171D30]/12 dark:border-white/14 bg-white/95 dark:bg-[#121214]/95 backdrop-blur px-6 py-3">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <LokBrandLogo size="sm" surface={surface} />
            <div>
              <h1 className="font-serif text-xl leading-none">
                LOK Brand Asset Audit ({BRAND_CATALOG.length} verified services)
              </h1>
              <p className="mt-1 text-[11px] text-[#5E657A] dark:text-[#A1A1AA]">
                Dev-only verification surface · Zero runtime external logo APIs · All assets local under /brands/
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('sheet')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                tab === 'sheet'
                  ? 'bg-[#18213B] text-white dark:bg-[#F4F4F5] dark:text-[#060606]'
                  : 'border border-[#171D30]/15 dark:border-white/16 text-[#171D30] dark:text-[#F4F4F5]'
              }`}
            >
              Asset Contact Sheet
            </button>
            <button
              type="button"
              onClick={() => setTab('preview')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                tab === 'preview'
                  ? 'bg-[#18213B] text-white dark:bg-[#F4F4F5] dark:text-[#060606]'
                  : 'border border-[#171D30]/15 dark:border-white/16 text-[#171D30] dark:text-[#F4F4F5]'
              }`}
            >
              Vault UI Preview
            </button>
            <button
              type="button"
              onClick={toggleSurface}
              aria-label="Toggle light/dark preview"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#171D30]/15 dark:border-white/16 px-3 py-1.5 text-xs font-medium text-[#171D30] dark:text-[#F4F4F5] cursor-pointer"
            >
              {surface === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              <span>{surface === 'light' ? 'Dark' : 'Light'}</span>
            </button>
          </div>
        </div>
      </header>

      {tab === 'sheet' ? (
        <main className="mx-auto max-w-7xl px-6 py-6 space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-[#171D30]/15 dark:border-white/16 bg-white dark:bg-[#121214] px-3 py-1.5 flex-1 min-w-[240px]">
              <Search className="h-3.5 w-3.5 text-[#5E657A] dark:text-[#A1A1AA]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, id, domain, alias..."
                className="w-full bg-transparent text-xs text-[#171D30] dark:text-[#F4F4F5] placeholder:text-[#5E657A]/60 dark:placeholder:text-[#A1A1AA]/60 focus:outline-none"
              />
            </div>

            <select
              aria-label="Category filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'All' | BrandCategory)}
              className="rounded-lg border border-[#171D30]/15 dark:border-white/16 bg-white dark:bg-[#121214] px-3 py-1.5 text-xs text-[#171D30] dark:text-[#F4F4F5]"
            >
              <option value="All" className="bg-white dark:bg-[#121214] text-[#171D30] dark:text-[#F4F4F5]">All categories ({BRAND_CATALOG.length})</option>
              {BRAND_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} className="bg-white dark:bg-[#121214] text-[#171D30] dark:text-[#F4F4F5]">
                  {cat} ({BRAND_CATALOG.filter((b) => b.category === cat).length})
                </option>
              ))}
            </select>

            <span className="text-xs font-mono text-[#5E657A] dark:text-[#A1A1AA]">
              Showing {filteredBrands.length} / {BRAND_CATALOG.length}
            </span>
          </div>

          {grouped.map(([cat, brands]) => (
            <section key={cat} className="space-y-3" data-audit-category={cat}>
              <div className="flex items-baseline justify-between border-b border-[#171D30]/12 dark:border-white/14 pb-1.5">
                <h2 className="font-serif text-2xl">{cat}</h2>
                <span className="text-xs font-mono text-[#5E657A] dark:text-[#A1A1AA]">
                  {brands.length} assets
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {brands.map((brand) => (
                  <div
                    key={brand.id}
                    data-audit-brand={brand.id}
                    className="flex items-center gap-3 rounded-xl border border-[#171D30]/10 dark:border-white/12 bg-white dark:bg-[#121214] p-2.5"
                  >
                    <div className="flex items-center gap-1.5 shrink-0">
                      <BrandLogoMark brand={brand} size="sm" />
                      <BrandLogoMark brand={brand} size="lg" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium truncate">{brand.displayName}</div>
                      <div className="text-[10px] font-mono text-[#5E657A] dark:text-[#A1A1AA] truncate">
                        {brand.id} · {brand.primaryDomain}
                      </div>
                      <div className="text-[9px] text-[#5E657A] dark:text-[#A1A1AA] truncate">
                        {brand.source} · {brand.assetFormat.toUpperCase()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </main>
      ) : (
        <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#5E657A] dark:text-[#A1A1AA]">
              Test credential creation autocomplete, disambiguation, Browse Brands popover, and credential list/detail rendering.
            </p>
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="rounded-lg bg-[#18213B] dark:bg-[#F4F4F5] text-white dark:text-[#060606] px-3.5 py-2 text-xs font-medium cursor-pointer"
            >
              {showForm ? 'View Credential List & Detail' : 'Open Credential Form'}
            </button>
          </div>

          {showForm ? (
            <div className="rounded-2xl border border-[#171D30]/12 dark:border-white/14 overflow-hidden bg-white dark:bg-[#121214] shadow-sm min-h-[640px]">
              <CredentialFormView
                initialItem={null}
                collections={[]}
                breadcrumbSection="All items"
                onCancel={() => setShowForm(false)}
                onSave={(saved) => {
                  setListItems((prev) => [saved, ...prev]);
                  setSelectedItem(saved);
                  setShowForm(false);
                }}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-[320px_1fr] rounded-2xl border border-[#171D30]/12 dark:border-white/14 overflow-hidden bg-white dark:bg-[#121214] min-h-[580px]">
              <CredentialList
                title="Audit Vault Preview"
                items={listItems.filter((i) =>
                  !listSearch.trim()
                    ? true
                    : i.title.toLowerCase().includes(listSearch.toLowerCase()) ||
                      i.websiteUrl.toLowerCase().includes(listSearch.toLowerCase())
                )}
                selectedId={selectedItem?.id ?? null}
                searchQuery={listSearch}
                sortMode={sortMode}
                onSortChange={setSortMode}
                onSearchChange={setListSearch}
                onSelect={setSelectedItem}
                onAddNew={() => setShowForm(true)}
              />
              <CredentialDetail
                item={selectedItem}
                collections={[]}
                revealDurationSeconds={15}
                onEdit={() => setShowForm(true)}
                onDuplicate={() => {}}
                onToggleFavorite={() => {}}
                onMoveToCollection={() => {}}
                onMoveToTrash={() => {}}
                onRestoreFromTrash={() => {}}
                onPermanentDelete={() => {}}
                onCopyField={() => {}}
              />
            </div>
          )}

          {/* Neutral Monogram + Custom Fallback Strip */}
          <div className="rounded-xl border border-[#171D30]/10 dark:border-white/12 bg-white dark:bg-[#121214] p-4 flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2.5">
              <ServiceIcon title="Local Portal" category="personal" size="sm" />
              <ServiceIcon title="Local Portal" category="personal" size="lg" />
              <span className="text-xs">Unknown service → neutral fallback monogram</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ServiceIcon title="Studio Guest WiFi" category="wifi" size="sm" />
              <ServiceIcon title="Studio Guest WiFi" category="wifi" size="lg" />
              <span className="text-xs">Wi-Fi category icon</span>
            </div>
          </div>
        </main>
      )}
    </div>
  );
};
