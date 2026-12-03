import React, { useEffect, useState } from 'react';
import { ArrowSquareOut, Plus, Trash } from '@phosphor-icons/react';
import {
  PolarisBackArrowIcon,
  PolarisCloseIcon,
  PolarisSearchIcon,
} from '../../../components/PolarisIcons';
import type {
  CatalogProduct,
  MerchandisingRule,
  SynonymGroup,
} from '../../../../shared/types';

type SearchIndexTab = 'boosts' | 'synonyms';
type SearchScreen = 'index' | 'boost_form' | 'synonym_form';

interface Props {
  products: CatalogProduct[];
  rules: MerchandisingRule[];
  synonyms: SynonymGroup[];
  prefillSynonymTerm?: string | null;
  onClearPrefills: () => void;
  onPreviewSearchQuery: (query: string) => void;
  onSaveRule: (rule: Omit<MerchandisingRule, 'id'> & { id?: string }) => Promise<void>;
  onDeleteRule: (id: string) => Promise<void>;
  onSaveSynonym: (syn: Omit<SynonymGroup, 'id'> & { id?: string }) => Promise<void>;
  onDeleteSynonym: (id: string) => Promise<void>;
}

function getMinPrice(product: CatalogProduct): number {
  return Math.min(...product.variants.map((v) => v.price));
}

export const AdminMerchandisingTab: React.FC<Props> = ({
  products,
  rules,
  synonyms,
  prefillSynonymTerm,
  onClearPrefills,
  onPreviewSearchQuery,
  onSaveRule,
  onDeleteRule,
  onSaveSynonym,
  onDeleteSynonym,
}) => {
  const [activeTab, setActiveTab] = useState<SearchIndexTab>('boosts');
  const [screen, setScreen] = useState<SearchScreen>('index');
  const [listFilter, setListFilter] = useState('');

  // Product Boost Form state (1 Boost = 1 Product)
  const [editingBoostId, setEditingBoostId] = useState<string | undefined>(undefined);
  const [boostProductId, setBoostProductId] = useState<string>('');
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [boostTermInput, setBoostTermInput] = useState('');
  const [boostTerms, setBoostTerms] = useState<string[]>([]);

  // Synonym Group Form state
  const [editingSynId, setEditingSynId] = useState<string | undefined>(undefined);
  const [synWordInput, setSynWordInput] = useState('');
  const [synChips, setSynChips] = useState<string[]>([]);
  const [synTitle, setSynTitle] = useState('');

  useEffect(() => {
    if (prefillSynonymTerm) {
      setActiveTab('synonyms');
      setEditingSynId(undefined);
      setSynChips([prefillSynonymTerm.toLowerCase()]);
      setSynTitle(prefillSynonymTerm.charAt(0).toUpperCase() + prefillSynonymTerm.slice(1));
      setSynWordInput('');
      setScreen('synonym_form');
      onClearPrefills();
    }
  }, [prefillSynonymTerm, onClearPrefills]);

  const productById = new Map(products.map((p) => [p.id, p]));
  const selectedBoostProduct = boostProductId ? productById.get(boostProductId) ?? null : null;

  // --- Boost Form Helpers ---
  const openCreateBoost = () => {
    setEditingBoostId(undefined);
    setBoostProductId('');
    setProductPickerOpen(true);
    setProductSearch('');
    setBoostTermInput('');
    setBoostTerms([]);
    setScreen('boost_form');
  };

  const openEditBoost = (rule: MerchandisingRule) => {
    setEditingBoostId(rule.id);
    setBoostProductId(rule.pinnedProductIds[0] ?? '');
    setProductPickerOpen(false);
    setProductSearch('');
    setBoostTermInput('');
    setBoostTerms(rule.queries);
    setScreen('boost_form');
  };

  const addBoostTermChip = () => {
    const tokens = boostTermInput
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (tokens.length === 0) return;

    const merged = [...boostTerms];
    for (const token of tokens) {
      if (!merged.includes(token)) merged.push(token);
    }
    setBoostTerms(merged);
    setBoostTermInput('');
  };

  const pendingBoostTerms = boostTermInput
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  const effectiveBoostTerms = Array.from(new Set([...boostTerms, ...pendingBoostTerms]));
  const canSaveBoost = Boolean(selectedBoostProduct) && effectiveBoostTerms.length >= 1;

  // Soft conflict detection against other active boosts
  const conflictingTerms = effectiveBoostTerms.filter((term) =>
    rules.some((r) => r.id !== editingBoostId && r.queries.includes(term))
  );

  const handleSaveBoost = async () => {
    if (!selectedBoostProduct || effectiveBoostTerms.length === 0) return;
    await onSaveRule({
      id: editingBoostId,
      name: `${selectedBoostProduct.title} boost`,
      queries: effectiveBoostTerms,
      pinnedProductIds: [selectedBoostProduct.id],
      buriedProductIds: [],
      active: true,
    });
    setActiveTab('boosts');
    setScreen('index');
  };

  const handleDeleteBoost = async () => {
    if (editingBoostId) {
      await onDeleteRule(editingBoostId);
    }
    setActiveTab('boosts');
    setScreen('index');
  };

  // --- Synonym Form Helpers ---
  const openCreateSynonym = () => {
    setEditingSynId(undefined);
    setSynWordInput('');
    setSynChips([]);
    setSynTitle('');
    setScreen('synonym_form');
  };

  const openEditSynonym = (syn: SynonymGroup) => {
    setEditingSynId(syn.id);
    setSynWordInput('');
    setSynChips(syn.terms);
    setSynTitle(syn.sourceTerm || syn.terms[0] || '');
    setScreen('synonym_form');
  };

  const addSynonymChip = () => {
    const tokens = synWordInput
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (tokens.length === 0) return;

    const merged = [...synChips];
    for (const token of tokens) {
      if (!merged.includes(token)) merged.push(token);
    }
    setSynChips(merged);
    if (!synTitle && merged[0]) {
      setSynTitle(merged[0].charAt(0).toUpperCase() + merged[0].slice(1));
    }
    setSynWordInput('');
  };

  const pendingSynTerms = synWordInput
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  const effectiveSynTerms = Array.from(new Set([...synChips, ...pendingSynTerms]));
  const canSaveSynonym = effectiveSynTerms.length >= 2;

  const handleSaveSynonym = async () => {
    if (effectiveSynTerms.length < 2) return;
    await onSaveSynonym({
      id: editingSynId,
      type: 'bidirectional',
      sourceTerm: synTitle.trim() || effectiveSynTerms[0],
      terms: effectiveSynTerms,
      active: true,
    });
    setActiveTab('synonyms');
    setScreen('index');
  };

  const handleDeleteSynonym = async () => {
    if (editingSynId) {
      await onDeleteSynonym(editingSynId);
    }
    setActiveTab('synonyms');
    setScreen('index');
  };

  const filteredPickerProducts = products.filter((p) =>
    p.title.toLowerCase().includes(productSearch.trim().toLowerCase())
  );

  // ============================================================================
  // SCREEN 1: SEARCH INDEX (QuickSEO + Shadcn inspired 2-Tab Rules Workspace)
  // ============================================================================
  if (screen === 'index') {
    const filterTerm = listFilter.trim().toLowerCase();
    const visibleRules = filterTerm
      ? rules.filter((r) => {
          const prod = productById.get(r.pinnedProductIds[0] ?? '');
          return (
            r.name.toLowerCase().includes(filterTerm) ||
            (prod?.title.toLowerCase().includes(filterTerm) ?? false) ||
            r.queries.some((q) => q.toLowerCase().includes(filterTerm))
          );
        })
      : rules;

    const visibleSynonyms = filterTerm
      ? synonyms.filter(
          (s) =>
            (s.sourceTerm ?? '').toLowerCase().includes(filterTerm) ||
            s.terms.some((t) => t.toLowerCase().includes(filterTerm))
        )
      : synonyms;

    return (
      <div className="w-full space-y-6">
        {/* Responsive Page Header (wraps cleanly so CTA never clips on narrow viewports) */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <h1 className="text-[22px] font-bold tracking-tight text-[#0F172A] leading-tight">
              Search
            </h1>
            <p className="text-[14px] text-[#64748B]">
              Manage product boosts and synonym groups to control storefront search relevance.
            </p>
          </div>

          <button
            type="button"
            onClick={activeTab === 'boosts' ? openCreateBoost : openCreateSynonym}
            className="polaris-btn-primary px-4 py-2 text-[13px] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
          >
            <Plus size={15} weight="bold" />
            <span>{activeTab === 'boosts' ? 'Create product boost' : 'Create synonym group'}</span>
          </button>
        </div>

        {/* QuickSEO-inspired Segmented Toolbar + Rules Card */}
        <div className="polaris-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E6E8EE] bg-[#F8F9FB]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Segmented Pill Switcher */}
            <div className="inline-flex items-center p-1 rounded-lg bg-[#EFF2F6] border border-[#E2E8F0] self-start">
              {(
                [
                  { id: 'boosts', label: 'Product boosts', count: rules.length },
                  { id: 'synonyms', label: 'Synonyms', count: synonyms.length },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-1.5 rounded-md text-[13px] font-semibold inline-flex items-center gap-2 transition cursor-pointer ${
                      active
                        ? 'bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded text-[11px] font-semibold ${
                        active
                          ? 'bg-[#EFF6FF] text-[#2563EB]'
                          : 'bg-[#E2E8F0]/70 text-[#64748B]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Inline Quick Filter */}
            <div className="relative w-full sm:w-64">
              <PolarisSearchIcon
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8] pointer-events-none"
              />
              <input
                type="text"
                value={listFilter}
                onChange={(e) => setListFilter(e.target.value)}
                placeholder={
                  activeTab === 'boosts'
                    ? 'Filter boosts or keywords...'
                    : 'Filter synonym groups...'
                }
                className="polaris-input w-full pl-8 pr-3 py-1.5 text-[13px] bg-white"
              />
            </div>
          </div>

          {/* Tab: Product boosts list */}
          {activeTab === 'boosts' && (
            <div className="divide-y divide-[#F1F5F9]">
              {visibleRules.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <div className="text-[14px] font-semibold text-[#0F172A]">
                    {filterTerm ? `No boosts matching "${listFilter}"` : 'No product boosts yet'}
                  </div>
                  <p className="text-[13px] text-[#64748B]">
                    {filterTerm
                      ? 'Try a different keyword or clear the filter.'
                      : 'Click "Create product boost" to promote products for specific search terms.'}
                  </p>
                </div>
              ) : (
                visibleRules.map((rule) => {
                  const boostedProd = productById.get(rule.pinnedProductIds[0] ?? '');
                  const firstQuery = rule.queries[0] ?? '';
                  return (
                    <div
                      key={rule.id}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F8FAFC] transition"
                    >
                      <button
                        type="button"
                        onClick={() => openEditBoost(rule)}
                        className="flex items-start gap-3.5 text-left flex-1 min-w-0 cursor-pointer group"
                      >
                        {boostedProd && (
                          <img
                            src={boostedProd.imageUrl}
                            alt={boostedProd.title}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-lg object-cover border border-[#E6E8EE] shrink-0"
                          />
                        )}
                        <div className="min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14px] font-semibold text-[#0F172A] group-hover:text-[#2563EB] transition">
                              {boostedProd ? boostedProd.title : rule.name}
                            </span>
                            {boostedProd && (
                              <span className="text-[13px] font-medium text-[#64748B]">
                                ${getMinPrice(boostedProd).toFixed(2)}
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]">
                              Active
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {rule.queries.map((q) => (
                              <span
                                key={q}
                                className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[#334155] text-[12px] font-medium"
                              >
                                {q}
                              </span>
                            ))}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        {firstQuery && (
                          <button
                            type="button"
                            onClick={() => onPreviewSearchQuery(firstQuery)}
                            className="polaris-btn px-3 py-1.5 text-[12px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <ArrowSquareOut size={14} weight="bold" className="text-[#475569]" />
                            <span>Test in Storefront</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteRule(rule.id)}
                          className="p-1.5 rounded-lg border border-transparent hover:border-[#FECACA] hover:bg-[#FEF2F2] text-[#64748B] hover:text-[#DC2626] transition cursor-pointer"
                          title="Delete boost"
                          aria-label="Delete boost"
                        >
                          <Trash size={15} weight="bold" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Tab: Synonyms list */}
          {activeTab === 'synonyms' && (
            <div className="divide-y divide-[#F1F5F9]">
              {visibleSynonyms.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <div className="text-[14px] font-semibold text-[#0F172A]">
                    {filterTerm ? `No synonyms matching "${listFilter}"` : 'No synonym groups yet'}
                  </div>
                  <p className="text-[13px] text-[#64748B]">
                    {filterTerm
                      ? 'Try a different keyword or clear the filter.'
                      : 'Click "Create synonym group" to map equivalent search vocabulary.'}
                  </p>
                </div>
              ) : (
                visibleSynonyms.map((syn) => {
                  const firstTerm = syn.terms[0] ?? '';
                  return (
                    <div
                      key={syn.id}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F8FAFC] transition"
                    >
                      <button
                        type="button"
                        onClick={() => openEditSynonym(syn)}
                        className="text-left flex-1 min-w-0 cursor-pointer space-y-2 group"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[14px] font-semibold text-[#0F172A] group-hover:text-[#2563EB] capitalize transition">
                            {syn.sourceTerm || syn.terms[0]}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
                            {syn.terms.length} terms
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {syn.terms.map((t) => (
                            <span
                              key={t}
                              className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[#334155] text-[12px] font-medium"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        {firstTerm && (
                          <button
                            type="button"
                            onClick={() => onPreviewSearchQuery(firstTerm)}
                            className="polaris-btn px-3 py-1.5 text-[12px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <ArrowSquareOut size={14} weight="bold" className="text-[#475569]" />
                            <span>Test in Storefront</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteSynonym(syn.id)}
                          className="p-1.5 rounded-lg border border-transparent hover:border-[#FECACA] hover:bg-[#FEF2F2] text-[#64748B] hover:text-[#DC2626] transition cursor-pointer"
                          title="Delete synonym group"
                          aria-label="Delete synonym group"
                        >
                          <Trash size={15} weight="bold" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // SCREEN 2: CREATE / EDIT PRODUCT BOOST (Matches Reference Screenshot 2)
  // ============================================================================
  if (screen === 'boost_form') {
    return (
      <div className="w-full space-y-[28px]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setScreen('index')}
            className="p-2 rounded-lg hover:bg-[#E3E3E3] text-[#303030] transition cursor-pointer"
            title="Back to Search"
          >
            <PolarisBackArrowIcon size={22} />
          </button>
          <h1 className="text-[22px] font-bold tracking-tight text-[#0F172A] leading-tight">
            {editingBoostId ? 'Edit product boost' : 'Create new boost'}
          </h1>
        </div>

        {/* Card 1: Boosted product */}
        <div className="polaris-card p-[28px] space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">Boosted product</h2>
            {selectedBoostProduct && (
              <button
                type="button"
                onClick={() => setProductPickerOpen((v) => !v)}
                className="polaris-btn px-4 py-1.5 text-[14px] cursor-pointer"
              >
                {productPickerOpen ? 'Close' : 'Change'}
              </button>
            )}
          </div>

          {selectedBoostProduct && !productPickerOpen ? (
            <div className="flex items-center gap-5">
              <img
                src={selectedBoostProduct.imageUrl}
                alt={selectedBoostProduct.title}
                className="w-16 h-16 rounded-xl object-cover border border-[#EBEBEB] shrink-0"
              />
              <div className="space-y-1">
                <div className="text-[17px] font-semibold text-[#005BD3]">
                  {selectedBoostProduct.title}
                </div>
                <div className="text-[16px] font-semibold text-[#1A1A1A]">
                  ${getMinPrice(selectedBoostProduct).toFixed(2)}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative">
                <PolarisSearchIcon
                  size={20}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[#616161]"
                />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search products to boost"
                  className="polaris-input w-full pl-11 pr-4 py-2.5 text-[15px]"
                />
              </div>
              <div className="border border-[#EBEBEB] rounded-xl max-h-64 overflow-y-auto divide-y divide-[#EBEBEB]">
                {filteredPickerProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setBoostProductId(p.id);
                      setProductPickerOpen(false);
                    }}
                    className={`w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-[#F7F7F7] cursor-pointer ${p.id === boostProductId ? 'bg-[#E6F4EA]/50' : ''
                      }`}
                  >
                    <span className="flex items-center gap-4 min-w-0">
                      <img
                        src={p.imageUrl}
                        alt={p.title}
                        className="w-12 h-12 rounded-lg object-cover border border-[#EBEBEB] shrink-0"
                      />
                      <span className="text-[15px] font-medium text-[#1A1A1A] truncate">
                        {p.title}
                      </span>
                    </span>
                    <span className="text-[15px] font-semibold text-[#1A1A1A] shrink-0 ml-4">
                      ${getMinPrice(p).toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Card 2: Add search terms */}
        <div className="polaris-card p-[28px] space-y-5">
          <div className="space-y-1.5">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">Add search terms</h2>
            <p className="text-[15px] text-[#616161]">
              Boosted products are displayed on the search results page when customers search for these terms.
            </p>
          </div>

          <div>
            <label className="block text-[15px] font-medium text-[#303030] mb-2">
              Search term
            </label>
            <div className="flex gap-3">
              <div className="relative flex-1">
                <input
                  type="text"
                  maxLength={100}
                  value={boostTermInput}
                  onChange={(e) => setBoostTermInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addBoostTermChip();
                    }
                  }}
                  placeholder="Eg. Hat"
                  className="polaris-input w-full pl-4 pr-16 py-2.5 text-[15px]"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-[#616161]">
                  {boostTermInput.length}/100
                </span>
              </div>
              <button
                type="button"
                onClick={addBoostTermChip}
                className="polaris-btn px-5 py-2.5 text-[15px] cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>

          {boostTerms.length > 0 && (
            <div className="flex flex-wrap gap-2.5">
              {boostTerms.map((term) => (
                <span
                  key={term}
                  className="inline-flex items-center gap-2 min-h-[28px] px-3 py-1 rounded-md bg-[#E3E3E3] text-[#1A1A1A] text-[14px] font-medium"
                >
                  <span>{term}</span>
                  <button
                    type="button"
                    onClick={() => setBoostTerms((prev) => prev.filter((t) => t !== term))}
                    className="text-[#616161] hover:text-[#1A1A1A] cursor-pointer"
                  >
                    <PolarisCloseIcon size={14} />
                  </button>
                </span>
              ))}
            </div>
          )}

          {conflictingTerms.length > 0 && (
            <div className="p-3.5 rounded-lg bg-[#FFF8E6] border border-[#F2D58A] text-[14px] text-[#8A5A00]">
              Note: {conflictingTerms.map((t) => `"${t}"`).join(', ')} already exist in another product boost. Both products will share boosted priority.
            </div>
          )}
        </div>

        {/* Bottom Action Bar */}
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleDeleteBoost}
            className="polaris-btn-danger px-5 py-2.5 text-[15px] cursor-pointer"
          >
            Delete
          </button>
          <button
            type="button"
            disabled={!canSaveBoost}
            onClick={handleSaveBoost}
            className="polaris-btn-primary px-6 py-2.5 text-[15px] cursor-pointer disabled:bg-[#CCCCCC] disabled:border-[#CCCCCC] disabled:text-[#616161] disabled:cursor-not-allowed"
          >
            Save
          </button>
        </div>
      </div>
    );
  }

  // ============================================================================
  // SCREEN 3: CREATE / EDIT SYNONYM GROUP (Matches Reference Screenshot 1)
  // ============================================================================
  return (
    <div className="w-full space-y-[28px]">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setScreen('index')}
          className="p-2 rounded-lg hover:bg-[#E3E3E3] text-[#303030] transition cursor-pointer"
          title="Back to Search"
        >
          <PolarisBackArrowIcon size={22} />
        </button>
        <h1 className="text-[22px] font-bold tracking-tight text-[#0F172A] leading-tight">
          {editingSynId ? 'Edit synonym group' : 'Create synonym group'}
        </h1>
      </div>

      {/* Card 1: Add list of synonyms */}
      <div className="polaris-card p-[28px] space-y-5">
        <div className="space-y-1.5">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">Add list of synonyms</h2>
          <p className="text-[15px] text-[#616161]">
            Synonyms tell the search engine which words should be related to display even more relevant results.
          </p>
        </div>

        <div>
          <label className="block text-[15px] font-medium text-[#303030] mb-2">
            Synonym words
          </label>
          <div className="flex gap-3">
            <div className="relative flex-1">
              <input
                type="text"
                maxLength={50}
                value={synWordInput}
                onChange={(e) => setSynWordInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSynonymChip();
                  }
                }}
                placeholder="Eg. Cap"
                className="polaris-input w-full pl-4 pr-16 py-2.5 text-[15px]"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-[#616161]">
                {synWordInput.length}/50
              </span>
            </div>
            <button
              type="button"
              onClick={addSynonymChip}
              className="polaris-btn px-5 py-2.5 text-[15px] cursor-pointer"
            >
              Add
            </button>
          </div>
          <p className="text-[14px] text-[#616161] mt-2">Enter a minimum of 2 synonyms.</p>
        </div>

        {synChips.length > 0 && (
          <div className="flex flex-wrap gap-2.5 pt-1">
            {synChips.map((chip) => (
              <span
                key={chip}
                className="inline-flex items-center gap-2 min-h-[28px] px-3 py-1 rounded-md bg-[#E3E3E3] text-[#1A1A1A] text-[14px] font-medium"
              >
                <span>{chip}</span>
                <button
                  type="button"
                  onClick={() => setSynChips((prev) => prev.filter((c) => c !== chip))}
                  className="text-[#616161] hover:text-[#1A1A1A] cursor-pointer"
                >
                  <PolarisCloseIcon size={14} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Card 2: Enter synonym group title */}
      <div className="polaris-card p-[28px] space-y-4">
        <h2 className="text-[16px] font-semibold text-[#0F172A]">Enter synonym group title</h2>
        <div>
          <label className="block text-[15px] font-medium text-[#303030] mb-2">Title</label>
          <div className="relative">
            <input
              type="text"
              maxLength={50}
              value={synTitle}
              onChange={(e) => setSynTitle(e.target.value)}
              placeholder="Eg. Watering can"
              className="polaris-input w-full pl-4 pr-16 py-2.5 text-[15px]"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-[#616161]">
              {synTitle.length}/50
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={handleDeleteSynonym}
          className="polaris-btn-danger px-5 py-2.5 text-[15px] cursor-pointer"
        >
          Delete
        </button>
        <button
          type="button"
          disabled={!canSaveSynonym}
          onClick={handleSaveSynonym}
          className="polaris-btn-primary px-6 py-2.5 text-[15px] cursor-pointer disabled:bg-[#CCCCCC] disabled:border-[#CCCCCC] disabled:text-[#616161] disabled:cursor-not-allowed"
        >
          Save
        </button>
      </div>
    </div>
  );
};
