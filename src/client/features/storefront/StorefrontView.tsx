import React, { useCallback, useEffect, useState } from 'react';
import { Check, Signpost, X } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { PredictiveSearchBar } from './components/PredictiveSearchBar';
import { FacetSidebar } from './components/FacetSidebar';
import { ProductGrid } from './components/ProductGrid';
import { ProductDetailModal } from './components/ProductDetailModal';
import type {
  ActiveFiltersPayload,
  CatalogProduct,
  CollectionInfo,
  PredictiveSearchResponse,
  ProductRecommendationsResponse,
  ProductVariant,
  SearchResponse,
  SortOption,
} from '../../../shared/types';

interface Props {
  collections: CollectionInfo[];
  initialQuery?: string | null;
  onClearInitialQuery?: () => void;
  onTelemetryRecorded: () => void;
}

type ScenarioId = 'typo' | 'synonym' | 'semantic' | 'sku' | 'redirect' | 'variant_trap';

const INTERACTIVE_SCENARIOS: Array<{
  id: ScenarioId;
  label: string;
  q: string;
  col?: string;
  nextFilters?: ActiveFiltersPayload;
}> = [
  { id: 'typo', label: 'Typo Tolerance ("watrproof jcket")', q: 'watrproof jcket' },
  { id: 'synonym', label: 'Bilingual Synonym ("jas hujan")', q: 'jas hujan' },
  { id: 'semantic', label: 'Semantic Concept ("winter storm")', q: 'winter storm' },
  { id: 'sku', label: 'Exact SKU ("ARC-BT-402-BLK-42")', q: 'ARC-BT-402-BLK-42' },
  { id: 'redirect', label: 'Redirect ("kebijakan retur")', q: 'kebijakan retur' },
  {
    id: 'variant_trap',
    label: 'Variant Trap Check (Blue + Size M + In Stock)',
    q: '',
    col: 'outerwear-apparel',
    nextFilters: { inStockOnly: true, selections: { color: ['Blue'], size: ['M'] } },
  },
];

export const StorefrontView: React.FC<Props> = ({
  collections,
  initialQuery,
  onClearInitialQuery,
  onTelemetryRecorded,
}) => {
  const [query, setQuery] = useState(initialQuery ?? '');
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery ?? '');
  const [collectionHandle, setCollectionHandle] = useState<string>('');
  const [activeScenarioId, setActiveScenarioId] = useState<ScenarioId | null>(null);
  const [sort, setSort] = useState<SortOption>('relevance');
  const [filters, setFilters] = useState<ActiveFiltersPayload>({
    inStockOnly: false,
    selections: {},
  });

  const [searchRes, setSearchRes] = useState<SearchResponse | null>(null);
  const [predictive, setPredictive] = useState<PredictiveSearchResponse | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const [activeProduct, setActiveProduct] = useState<CatalogProduct | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [recommendations, setRecommendations] = useState<ProductRecommendationsResponse | null>(
    null
  );
  const [cartBanner, setCartBanner] = useState<string | null>(null);

  const executeSearch = useCallback(
    async (
      qOverride?: string,
      colOverride?: string,
      filtersOverride?: ActiveFiltersPayload,
      sortOverride?: SortOption,
      recordAnalytics = false
    ) => {
      const effectiveQuery = qOverride !== undefined ? qOverride : submittedQuery;
      const effectiveCol = colOverride !== undefined ? colOverride : collectionHandle;
      const effectiveFilters = filtersOverride !== undefined ? filtersOverride : filters;
      const effectiveSort = sortOverride !== undefined ? sortOverride : sort;

      const res = await api.searchStorefront({
        query: effectiveQuery,
        collectionHandle: effectiveCol || undefined,
        filters: effectiveFilters,
        sort: effectiveSort,
        recordAnalytics,
      });
      setSearchRes(res);
      if (recordAnalytics) {
        onTelemetryRecorded();
      }
    },
    [submittedQuery, collectionHandle, filters, sort, onTelemetryRecorded]
  );

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
      setSubmittedQuery(initialQuery);
      onClearInitialQuery?.();
    }
  }, [initialQuery, onClearInitialQuery]);

  useEffect(() => {
    executeSearch();
  }, [executeSearch]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      api.predictiveSearch(query).then((res) => {
        if (!cancelled) setPredictive(res);
      });
    }, 80);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActiveScenarioId(null);
    setSubmittedQuery(query);
    setDropdownOpen(false);
    await executeSearch(query, collectionHandle, filters, sort, true);
  };

  const applyPresetScenario = async (preset: {
    id?: ScenarioId;
    q: string;
    col?: string;
    nextFilters?: ActiveFiltersPayload;
  }) => {
    const nextCol = preset.col ?? '';
    const nextFlt = preset.nextFilters ?? { inStockOnly: false, selections: {} };
    setActiveScenarioId(preset.id ?? null);
    setQuery(preset.q);
    setSubmittedQuery(preset.q);
    setCollectionHandle(nextCol);
    setFilters(nextFlt);
    setDropdownOpen(false);
    await executeSearch(preset.q, nextCol, nextFlt, 'relevance', Boolean(preset.q));
  };

  const toggleFacetValue = async (facetKey: string, val: string) => {
    const current = filters.selections?.[facetKey] ?? [];
    const exists = current.includes(val);
    const updatedArr = exists ? current.filter((x) => x !== val) : [...current, val];
    const nextFilters: ActiveFiltersPayload = {
      ...filters,
      selections: {
        ...(filters.selections ?? {}),
        [facetKey]: updatedArr,
      },
    };
    setFilters(nextFilters);
    if (!exists) {
      await api.sendTelemetry({ type: 'filter_applied', filterKey: facetKey, filterValue: val });
      onTelemetryRecorded();
    }
  };

  const clearAllFilters = () => {
    setActiveScenarioId(null);
    setQuery('');
    setSubmittedQuery('');
    setFilters({ inStockOnly: false, selections: {} });
  };

  const openProductDetail = async (product: CatalogProduct, fromRecommendation = false) => {
    setDropdownOpen(false);
    setActiveProduct(product);
    const firstAvailable =
      product.variants.find((v) => v.inventoryQuantity > 0) ?? product.variants[0] ?? null;
    setSelectedVariant(firstAvailable);

    if (fromRecommendation) {
      await api.sendTelemetry({ type: 'recommendation_click', productId: product.id });
    } else {
      await api.sendTelemetry({
        type: 'search_click',
        query: submittedQuery || query,
        productId: product.id,
      });
    }
    onTelemetryRecorded();

    const recs = await api.getRecommendations(product.id);
    setRecommendations(recs);
  };

  const handleCompleteSimulatedOrder = async (
    productIds: string[],
    total: number,
    label: string
  ) => {
    await api.sendTelemetry({ type: 'order_completed', productIds, orderTotal: total });
    onTelemetryRecorded();
    setCartBanner(`Attributed Discovery Order Recorded: ${label} ($${total})`);
    setTimeout(() => setCartBanner(null), 5000);
  };

  const activePills = Object.entries(filters.selections ?? {}).flatMap(([key, vals]) =>
    vals.map((val) => ({ key, val }))
  );

  const hasActiveFilters =
    activePills.length > 0 ||
    Boolean(filters.inStockOnly) ||
    filters.minPrice !== undefined ||
    filters.maxPrice !== undefined ||
    Boolean(submittedQuery);

  return (
    <div className="space-y-6">
      <div className="polaris-card p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[22px] font-bold tracking-tight text-[#0F172A]">
                Atelier Meridian Storefront
              </h1>
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]">
                Live Sandbox
              </span>
            </div>
            <p className="text-[13px] text-[#64748B] leading-relaxed">
              Test typo tolerance, bilingual synonyms, exact SKUs, variant-level stock filters, and product bundles live.
            </p>
          </div>

          <PredictiveSearchBar
            query={query}
            predictive={predictive}
            dropdownOpen={dropdownOpen}
            onQueryChange={setQuery}
            onDropdownOpenChange={setDropdownOpen}
            onSubmit={handleSearchSubmit}
            onClear={() => {
              setQuery('');
              setSubmittedQuery('');
            }}
            onSelectProduct={(p) => openProductDetail(p, false)}
            onSelectPopularQuery={(pq) => applyPresetScenario({ q: pq })}
            onSelectCollection={(handle) => {
              setCollectionHandle(handle);
              setDropdownOpen(false);
            }}
          />
        </div>

        {/* 1-Click Scenario Bar */}
        <div className="pt-4 border-t border-[#F1F5F9] flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#64748B] mr-1">
            Try a quick test:
          </span>
          {INTERACTIVE_SCENARIOS.map((scenario) => {
            const isSelected = activeScenarioId === scenario.id;
            return (
              <button
                key={scenario.id}
                type="button"
                onClick={() => applyPresetScenario(scenario)}
                className={`px-3 py-1.5 text-xs rounded-lg border transition cursor-pointer ${
                  isSelected
                    ? 'border-[#059669]/40 bg-[#ECFDF5] text-[#059669] font-semibold'
                    : 'bg-white border-[#E2E8F0] text-[#334155] font-medium hover:border-[#2563EB]/40 hover:bg-[#F8FAFC]'
                }`}
              >
                {scenario.label}
              </button>
            );
          })}
        </div>

        {/* Collection Navigation */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCollectionHandle('')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              collectionHandle === ''
                ? 'bg-[#0F172A] text-white'
                : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0] hover:text-[#0F172A]'
            }`}
          >
            All Catalog
          </button>
          {collections.map((col) => (
            <button
              key={col.handle}
              type="button"
              onClick={() => setCollectionHandle(col.handle)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                collectionHandle === col.handle
                  ? 'bg-[#0F172A] text-white'
                  : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0] hover:text-[#0F172A]'
              }`}
            >
              {col.title} <span className="opacity-70">({col.productCount})</span>
            </button>
          ))}
        </div>
      </div>

      {cartBanner && (
        <div className="p-3.5 rounded-lg border border-[#346538]/30 bg-[#EDF3EC] text-[#346538] text-xs font-medium flex items-center justify-between">
          <span className="inline-flex items-center gap-2">
            <Check size={15} weight="bold" />
            {cartBanner}
          </span>
          <button onClick={() => setCartBanner(null)}>
            <X size={14} weight="bold" />
          </button>
        </div>
      )}

      {searchRes?.redirectUrl && (
        <div className="card-editorial p-5 border-l-4 border-l-[#1F6C9F] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-[#E1F3FE] text-[#1F6C9F]">
              <Signpost size={20} weight="bold" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[#111111]">
                Search Redirect Triggered for "{submittedQuery}"
              </div>
              <div className="text-xs text-[#787774]">
                In production Shopify storefront, the shopper is automatically routed to{' '}
                <code className="font-mono-tech text-[#1F6C9F] font-medium">
                  {searchRes.redirectUrl}
                </code>
              </div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[10px] uppercase tracking-wider bg-[#E1F3FE] text-[#1F6C9F] font-mono-tech">
            HTTP 302 Target
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <FacetSidebar
          facets={searchRes?.facets ?? []}
          filters={filters}
          appliedSettings={searchRes?.appliedSettings}
          hasActiveFilters={hasActiveFilters}
          onInStockChange={(checked) =>
            setFilters((prev) => ({ ...prev, inStockOnly: checked }))
          }
          onPriceChange={(field, value) =>
            setFilters((prev) => ({ ...prev, [field]: value }))
          }
          onToggleFacet={toggleFacetValue}
          onResetAll={clearAllFilters}
        />

        <ProductGrid
          searchRes={searchRes}
          submittedQuery={submittedQuery}
          sort={sort}
          activePills={activePills}
          onSortChange={setSort}
          onRemovePill={toggleFacetValue}
          onResetAll={clearAllFilters}
          onSelectProduct={(p) => openProductDetail(p, false)}
        />
      </div>

      {activeProduct && (
        <ProductDetailModal
          product={activeProduct}
          selectedVariant={selectedVariant}
          recommendations={recommendations}
          onSelectVariant={setSelectedVariant}
          onClose={() => setActiveProduct(null)}
          onOpenRecommendation={(p) => openProductDetail(p, true)}
          onCompleteOrder={handleCompleteSimulatedOrder}
        />
      )}
    </div>
  );
};
