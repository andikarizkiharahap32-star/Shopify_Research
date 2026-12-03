import React from 'react';
import type { ActiveFiltersPayload, FacetGroup, StoreSettings } from '../../../../shared/types';

interface Props {
  facets: FacetGroup[];
  filters: ActiveFiltersPayload;
  appliedSettings?: StoreSettings;
  hasActiveFilters: boolean;
  onInStockChange: (checked: boolean) => void;
  onPriceChange: (field: 'minPrice' | 'maxPrice', value: number | undefined) => void;
  onToggleFacet: (facetKey: string, val: string) => void;
  onResetAll: () => void;
}

export const FacetSidebar: React.FC<Props> = ({
  facets,
  filters,
  appliedSettings,
  hasActiveFilters,
  onInStockChange,
  onPriceChange,
  onToggleFacet,
  onResetAll,
}) => {
  return (
    <aside className="polaris-card p-[28px] lg:col-span-3 space-y-6">
      <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-4">
        <span className="text-[16px] font-semibold text-[#1A1A1A]">Filters</span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetAll}
            className="text-[13px] text-[#C5221F] hover:underline font-medium cursor-pointer"
          >
            Reset all
          </button>
        )}
      </div>

      {/* Availability Filter */}
      <div className="pb-6 border-b border-[#EBEBEB] space-y-2.5">
        <label className="flex items-center justify-between min-h-[28px] cursor-pointer">
          <span className="text-[14px] font-semibold text-[#1A1A1A]">In stock only</span>
          <input
            type="checkbox"
            checked={Boolean(filters.inStockOnly)}
            onChange={(e) => onInStockChange(e.target.checked)}
            className="accent-[#303030] w-[18px] h-[18px] cursor-pointer"
          />
        </label>
        {appliedSettings && (
          <div className="text-[13px] text-[#616161]">
            Mode:{' '}
            <strong
              className={
                appliedSettings.variantLevelStockAccuracy
                  ? 'text-[#137333] font-semibold'
                  : 'text-[#956400] font-semibold'
              }
            >
              {appliedSettings.variantLevelStockAccuracy
                ? 'Variant-level exact'
                : 'Legacy product-level'}
            </strong>
          </div>
        )}
      </div>

      {/* Dynamic Facet Groups (no cramped inner scrollbars clipping items!) */}
      {facets.map((group) => (
        <div key={group.key} className="pb-6 border-b border-[#EBEBEB] last:border-b-0 last:pb-0">
          <div className="text-[15px] font-semibold text-[#1A1A1A] mb-3.5">{group.label}</div>

          {group.displayType === 'price_range' ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#616161] mb-1.5">
                  Min (${group.minBound ?? 0})
                </label>
                <input
                  type="number"
                  placeholder={String(group.minBound ?? 0)}
                  value={filters.minPrice ?? ''}
                  onChange={(e) =>
                    onPriceChange('minPrice', e.target.value ? Number(e.target.value) : undefined)
                  }
                  className="polaris-input w-full px-3 py-2 text-[14px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#616161] mb-1.5">
                  Max (${group.maxBound ?? 500})
                </label>
                <input
                  type="number"
                  placeholder={String(group.maxBound ?? 500)}
                  value={filters.maxPrice ?? ''}
                  onChange={(e) =>
                    onPriceChange('maxPrice', e.target.value ? Number(e.target.value) : undefined)
                  }
                  className="polaris-input w-full px-3 py-2 text-[14px]"
                />
              </div>
            </div>
          ) : group.displayType === 'color_swatch' ? (
            <div className="space-y-2">
              {group.buckets.map((bucket) => {
                const selected = Boolean(filters.selections?.[group.key]?.includes(bucket.value));
                return (
                  <button
                    key={bucket.value}
                    type="button"
                    onClick={() => onToggleFacet(group.key, bucket.value)}
                    className={`w-full min-h-[28px] px-2.5 py-1.5 rounded-lg border text-left text-[14px] flex items-center justify-between transition cursor-pointer ${
                      selected
                        ? 'border-[#137333] bg-[#E6F4EA]/60 font-semibold text-[#1A1A1A]'
                        : 'border-transparent hover:bg-[#F7F7F7] text-[#303030]'
                    } ${bucket.count === 0 ? 'opacity-45' : ''}`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-5 h-5 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: bucket.swatchHex ?? '#CCCCCC' }}
                      />
                      <span className="truncate">{bucket.label}</span>
                    </span>
                    <span className="text-[13px] text-[#616161] ml-2 shrink-0">
                      {bucket.count}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {group.buckets.map((bucket) => {
                const selected = Boolean(filters.selections?.[group.key]?.includes(bucket.value));
                return (
                  <label
                    key={bucket.value}
                    className={`flex items-center justify-between gap-3 min-h-[28px] px-1.5 py-1 rounded-md hover:bg-[#F7F7F7] text-[14px] cursor-pointer transition ${
                      bucket.count === 0 ? 'opacity-45' : ''
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => onToggleFacet(group.key, bucket.value)}
                        className="accent-[#303030] w-[18px] h-[18px] shrink-0 cursor-pointer"
                      />
                      <span className="truncate text-[#303030]">{bucket.label}</span>
                    </span>
                    <span className="text-[13px] text-[#616161] shrink-0">{bucket.count}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      ))}
    </aside>
  );
};
