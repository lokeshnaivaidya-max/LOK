import React from 'react';
import { ArrowDown, ArrowUp, Plus, Search, Star } from 'lucide-react';
import type { VaultItem, SidebarSection, CustomCollection } from '../../types/vault';
import { ServiceIcon } from '../branding/LokLogo';
import { CATEGORY_LABELS } from './VaultSidebar';

export type ListSortMode = 'az' | 'za' | 'recent';

interface CredentialListProps {
  title: string;
  items: VaultItem[];
  selectedId: string | null;
  searchQuery: string;
  sortMode: ListSortMode;
  onSortChange: (next: ListSortMode) => void;
  onSearchChange: (value: string) => void;
  onSelect: (item: VaultItem) => void;
  onAddNew: () => void;
  isTrash?: boolean;
  readOnly?: boolean;
  loading?: boolean;
  section: SidebarSection;
  collections: CustomCollection[];
  navigate: (section: SidebarSection) => void;
  toggleStar: (item: VaultItem) => void;
  children?: React.ReactNode;
}

export const CredentialList: React.FC<CredentialListProps> = ({
  title,
  items,
  selectedId,
  searchQuery,
  sortMode,
  onSortChange,
  onSearchChange,
  onSelect,
  onAddNew,
  isTrash = false,
  readOnly = false,
  loading = false,
  section,
  collections,
  navigate,
  toggleStar,
  children,
}) => {
  const cycleSort = () => {
    if (sortMode === 'az') onSortChange('za');
    else if (sortMode === 'za') onSortChange('recent');
    else onSortChange('az');
  };

  const sortLabel = sortMode === 'az' ? 'Name A–Z' : sortMode === 'za' ? 'Name Z–A' : 'Recently updated';

  const tabs: [SidebarSection, string][] = [
    ['all', 'All'],
    ['favorites', 'Favorites'],
    ['recent', 'Recent'],
  ];
  for (const c of collections) tabs.push([`collection:${c.id}`, c.name]);
  return (
    <section className="lok-gallery" aria-label={title}>
      <div className="lok-row">
        <div><h1>{section === 'all' || section === 'overview' ? 'Your vault.' : title}</h1><p className="lok-gallery-count">{loading ? 'Loading encrypted items…' : `${items.length} ${items.length === 1 ? 'item' : 'items'}`}</p></div>
        {!isTrash && !readOnly && (
          <button className="lok-new" onClick={onAddNew}>
            <Plus size={17} />
            Add login
          </button>
        )}
      </div>
      <div className="lok-row lok-controls">
        <div className="lok-tabs">
          {tabs.map(([id, name]) => (
            <button
              key={id}
              aria-pressed={section === id || (id === 'all' && section === 'overview')}
              onClick={() => navigate(id)}
            >
              {name}
            </button>
          ))}
        </div>
        <label>
          <Search size={17} />
          <input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label={`Filter ${title}`}
            placeholder="Search vault"
          />
        </label>
        <button className="lok-sort" type="button" onClick={cycleSort}>
          {sortLabel}
          {sortMode === 'za' ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
        </button>
      </div>
      {isTrash && <p className="lok-gallery-count">Deleted items remain encrypted. You can restore them within 30 days; older items remain until you explicitly delete them permanently.</p>}
      <div className="lok-grid">
        {loading && <div className="lok-loading" role="status"><span className="lok-loading-bar"/><p>Fetching your encrypted vault…</p></div>}
        {!items.length && !loading && (
          <div className="lok-empty-state">
            <h2>{searchQuery ? 'No matching items.' : isTrash ? 'Trash is empty.' : section === 'favorites' ? 'No favorites yet.' : section === 'all' || section === 'overview' ? 'Save your first login.' : 'No items here yet.'}</h2>
            <p>{searchQuery ? 'Try a different website or account name.' : isTrash ? 'Items you move to Trash will appear here.' : section === 'favorites' ? 'Select the star on any credential for quick access here.' : 'Choose a website, add your account and password, then save it to your encrypted vault.'}</p>
            {!searchQuery && !isTrash && !readOnly && section !== 'favorites' && <button className="lok-new" onClick={onAddNew}><Plus size={16}/>Add a login</button>}
          </div>
        )}
        {items.map((item) => {
          const expanded = item.id === selectedId;
          return (
            <div key={item.id} className={expanded ? 'lok-tile expanded' : 'lok-tile'}>
              <div className="lok-face">
                <button
                  type="button"
                  className="lok-open"
                  aria-expanded={expanded}
                  onClick={() => onSelect(item)}
                >
                  <strong>{item.title}</strong>
                  <span>
                    {item.username || item.email || item.wifiSsid || item.bankName || item.institution}
                  </span>
                  <small>
                    {CATEGORY_LABELS[item.category]} · {expanded ? 'Close ↑' : 'Open ↗'}
                  </small>
                  <span className="lok-watermark">
                    <ServiceIcon
                      title={item.title}
                      category={item.category}
                      brandId={item.brandId}
                      websiteUrl={item.websiteUrl}
                      customLogoDataUrl={item.customLogoDataUrl}
                      size="lg"
                    />
                  </span>
                </button>
                {!isTrash && !readOnly && (
                  <button
                    type="button"
                    aria-label={`Favorite ${item.title}`}
                    aria-pressed={item.favorite}
                    className="lok-star"
                    onClick={() => toggleStar(item)}
                  >
                    <Star size={17} fill={item.favorite ? 'currentColor' : 'none'} />
                  </button>
                )}
              </div>
              {expanded && children}
            </div>
          );
        })}

      </div>
    </section>
  );
};
