import React, { useMemo, useState } from 'react';
import type { CustomCollection, SidebarSection, VaultItem } from '../../types/vault';
import { CredentialList, type ListSortMode } from '../vault/CredentialList';
import { CredentialDetail } from '../vault/CredentialDetail';

const noop = () => {};
const sampleDate = '2026-12-01T10:00:00.000Z';
const sampleBase = {
  collectionId: 'demo-work', accountName: '', username: 'demo-user',
  email: 'demo@example.com', password: 'DEMO-only-not-a-real-password',
  websiteUrl: '', notes: 'Fictional sample. No real credentials are used.',
  tags: [], customFields: [], favorite: false, trashedAt: null,
  createdAt: sampleDate, updatedAt: sampleDate, passwordUpdatedAt: sampleDate, revision: 1,
};
const items: VaultItem[] = [
  { ...sampleBase, id: 'demo-github', title: 'GitHub', type: 'login', category: 'developer', favorite: true },
  { ...sampleBase, id: 'demo-instagram', title: 'Instagram', type: 'login', category: 'social', collectionId: null },
  { ...sampleBase, id: 'demo-api', title: 'Example API', type: 'developer', category: 'api_keys', password: '', apiKey: 'demo-not-a-real-api-key' },
];
const collections: CustomCollection[] = [
  { id: 'demo-work', name: 'Work', accent: 'sage', createdAt: sampleDate, updatedAt: sampleDate, revision: 1 },
];

export function VaultPreview() {
  const [section, setSection] = useState<SidebarSection>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<ListSortMode>('az');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return items.filter((item) => {
      const inSection = section === 'favorites' ? item.favorite :
        section.startsWith('collection:') ? item.collectionId === section.slice(11) : true;
      return inSection && [item.title, item.username, item.email, item.accountName]
        .some((value) => value.toLowerCase().includes(term));
    }).sort((a, b) => sort === 'recent' ? b.updatedAt.localeCompare(a.updatedAt) :
      sort === 'za' ? b.title.localeCompare(a.title) : a.title.localeCompare(b.title));
  }, [items, query, section, sort]);
  const selected = filtered.find((item) => item.id === selectedId) ?? null;

  const copySample = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setStatus(`Copied sample ${label.toLowerCase()}.`);
      return true;
    } catch {
      setStatus('Clipboard unavailable. You can select and copy the sample text manually.');
      return false;
    }
  };

  return (
    <section id="vault-preview" className="mt-12 scroll-mt-8 space-y-4" aria-labelledby="preview-title">
      <h2 id="preview-title" className="font-serif text-3xl sm:text-4xl">Try the vault preview.</h2>
      <p className="text-sm leading-relaxed">Search the sample logins, select one, then reveal or copy a sample password. This uses LOK's actual vault list and details with fictional, read-only data; nothing is saved or synced.</p>
      <div className="lok-access border border-[#090909]/12 dark:border-white/14 rounded-lg">
        <CredentialList
          title="Sample vault" items={filtered} selectedId={selected?.id ?? null}
          searchQuery={query} sortMode={sort} onSortChange={setSort}
          onSearchChange={(value) => { setQuery(value); setSelectedId(null); setStatus(''); }}
          onSelect={(item: VaultItem) => { setSelectedId(selectedId === item.id ? null : item.id); setStatus(''); }}
          onAddNew={noop} section={section} collections={collections}
          navigate={(value) => { setSection(value); setSelectedId(null); setStatus(''); }}
          toggleStar={noop} readOnly
        >
          {selected && (
            <div className="lok-detail">
              <CredentialDetail item={selected} collections={collections} revealDurationSeconds={20}
                readOnly onEdit={noop} onDuplicate={noop} onToggleFavorite={noop}
                onMoveToCollection={noop} onMoveToTrash={noop} onRestoreFromTrash={noop}
                onPermanentDelete={noop} onCopyField={copySample}
                onBackMobile={() => { setSelectedId(null); setStatus(''); }} />
            </div>
          )}
        </CredentialList>
      </div>
      <p role="status" className="text-xs">{status}</p>
      <a href="/auth" className="text-sm font-medium underline">Create your own vault ↗</a>
    </section>
  );
}
