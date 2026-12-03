import React, { useState } from 'react';
import { PolarisCloseIcon } from '../../../components/PolarisIcons';
import type {
  CollectionInfo,
  FilterDefinition,
  FilterValueGroup,
  StoreSettings,
} from '../../../../shared/types';

interface Props {
  filters: FilterDefinition[];
  valueGroups: FilterValueGroup[];
  collections: CollectionInfo[];
  settings: StoreSettings;
  onSaveFilters: (defs: FilterDefinition[]) => Promise<void>;
  onSaveGroup: (group: Omit<FilterValueGroup, 'id'> & { id?: string }) => Promise<void>;
  onDeleteGroup: (id: string) => Promise<void>;
  onUpdateSettings: (patch: Partial<StoreSettings>) => Promise<void>;
}

export const AdminFiltersTab: React.FC<Props> = ({
  filters,
  valueGroups,
  collections,
  settings,
  onSaveFilters,
  onSaveGroup,
  onDeleteGroup,
  onUpdateSettings,
}) => {
  const [groupLabel, setGroupLabel] = useState('');
  const [swatchHex, setSwatchHex] = useState('#2B4C7E');
  const [rawValuesInput, setRawValuesInput] = useState('');
  const [filterKeyForGroup, setFilterKeyForGroup] = useState('color');

  const moveFilter = async (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= filters.length) return;
    const copy = [...filters];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, moved);
    await onSaveFilters(copy);
  };

  const toggleFilterEnabled = async (id: string) => {
    const updated = filters.map((f) => (f.id === id ? { ...f, enabled: !f.enabled } : f));
    await onSaveFilters(updated);
  };

  const toggleCollectionScope = async (filterId: string, handle: string) => {
    const updated = filters.map((f) => {
      if (f.id !== filterId) return f;
      const exists = f.collectionHandles.includes(handle);
      const nextHandles = exists
        ? f.collectionHandles.filter((h) => h !== handle)
        : [...f.collectionHandles, handle];
      return { ...f, collectionHandles: nextHandles };
    });
    await onSaveFilters(updated);
  };

  const handleAddGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedRaw = rawValuesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!groupLabel.trim() || parsedRaw.length === 0) return;

    await onSaveGroup({
      filterKey: filterKeyForGroup,
      groupLabel: groupLabel.trim(),
      swatchHex: filterKeyForGroup === 'color' ? swatchHex : null,
      rawValues: parsedRaw,
    });
    setGroupLabel('');
    setRawValuesInput('');
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-[22px] font-bold tracking-tight text-[#0F172A]">
          Storefront filters &amp; swatches
        </h1>
        <p className="text-[14px] text-[#64748B]">
          Configure faceted navigation order, collection-specific filter trees, visual color swatch grouping, and variant-level inventory accuracy.
        </p>
      </div>

      {/* Engine Filtering Precision Controls */}
      <div className="polaris-card p-6 space-y-4">
        <h2 className="text-[15px] font-semibold text-[#0F172A]">
          Inventory &amp; facet evaluation engine
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="p-4 rounded-lg border border-[#E3E3E3] bg-[#FAFAFA] flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.variantLevelStockAccuracy}
              onChange={(e) =>
                onUpdateSettings({ variantLevelStockAccuracy: e.target.checked })
              }
              className="mt-1 accent-[#303030] h-4 w-4 shrink-0"
            />
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-semibold text-[#1A1A1A]">
                  Variant-level filter accuracy
                </span>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#E6F4EA] text-[#137333] whitespace-nowrap">
                  SKU verified
                </span>
              </div>
              <p className="text-xs text-[#616161] leading-relaxed">
                Ensures combined filters (Blue + Size M + In Stock) verify exact variant SKUs instead of matching parent products with sold-out combinations.
              </p>
            </div>
          </label>

          <label className="p-4 rounded-lg border border-[#E3E3E3] bg-[#FAFAFA] flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.hideOutOfStockProducts}
              onChange={(e) =>
                onUpdateSettings({ hideOutOfStockProducts: e.target.checked })
              }
              className="mt-1 accent-[#303030] h-4 w-4 shrink-0"
            />
            <div className="space-y-1.5">
              <div className="text-[13px] font-semibold text-[#1A1A1A]">
                Hide out-of-stock products
              </div>
              <p className="text-xs text-[#616161] leading-relaxed">
                Exclude completely sold-out products and dead variant values from collection grids and search results automatically.
              </p>
            </div>
          </label>

          <div className="p-4 rounded-lg border border-[#E3E3E3] bg-[#FAFAFA] flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="text-[13px] font-semibold text-[#1A1A1A]">
                Empty filter value behavior
              </div>
              <p className="text-xs text-[#616161] leading-relaxed">
                Control how filter options with 0 matching products appear on storefront sidebars.
              </p>
            </div>
            <select
              value={settings.emptyFilterBehavior}
              onChange={(e) =>
                onUpdateSettings({
                  emptyFilterBehavior: e.target.value as StoreSettings['emptyFilterBehavior'],
                })
              }
              className="polaris-input w-full px-3 py-1.5 text-xs font-medium bg-white"
            >
              <option value="hide">Hide zero-match values</option>
              <option value="bottom">Move zero-match values to bottom</option>
              <option value="show">Keep in default order</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Active Facet Definitions */}
        <div className="polaris-card p-6 lg:col-span-7">
          <div className="mb-4">
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              Active facet definitions
            </h2>
            <p className="text-xs text-[#616161] mt-1">
              Reorder priority or scope specific metafield filters to individual collections. Empty scope applies globally.
            </p>
          </div>

          <div className="divide-y divide-[#EBEBEB]">
            {filters.map((f, idx) => (
              <div key={f.id} className="py-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={f.enabled}
                      onChange={() => toggleFilterEnabled(f.id)}
                      className="mt-1 accent-[#303030] h-4 w-4 shrink-0"
                    />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13px] font-semibold text-[#1A1A1A]">{f.label}</span>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-[#F1F1F1] text-[#616161]">
                          {f.key}
                        </span>
                      </div>
                      <div className="text-xs text-[#616161]">
                        Source: {f.sourceType} · Display: {f.displayType} · Logic: OR within group, AND across groups
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveFilter(idx, -1)}
                      disabled={idx === 0}
                      className="polaris-btn px-2 py-1 text-[11px] disabled:opacity-35 cursor-pointer"
                    >
                      Up
                    </button>
                    <button
                      type="button"
                      onClick={() => moveFilter(idx, 1)}
                      disabled={idx === filters.length - 1}
                      className="polaris-btn px-2 py-1 text-[11px] disabled:opacity-35 cursor-pointer"
                    >
                      Down
                    </button>
                  </div>
                </div>

                {/* Collection Scope */}
                <div className="pl-7 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[#616161]">Scope:</span>
                  {f.collectionHandles.length === 0 && (
                    <span className="px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#E6F4EA] text-[#137333]">
                      All collections &amp; search
                    </span>
                  )}
                  {collections.map((c) => {
                    const active = f.collectionHandles.includes(c.handle);
                    return (
                      <button
                        key={c.handle}
                        type="button"
                        onClick={() => toggleCollectionScope(f.id, c.handle)}
                        className={`px-2.5 py-1 rounded-md text-xs border transition cursor-pointer ${active
                          ? 'bg-[#303030] text-white border-[#303030]'
                          : 'bg-white text-[#616161] border-[#E3E3E3] hover:border-[#8A8A8A]'
                          }`}
                      >
                        {c.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Filter Value Grouping & Swatches */}
        <div className="polaris-card p-6 lg:col-span-5 space-y-5">
          <div>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              Filter value grouping &amp; swatches
            </h2>
            <p className="text-xs text-[#616161] mt-1">
              Unify inconsistent variant names (such as Midnight Navy, Cobalt, Slate Blue) under clean storefront color swatches.
            </p>
          </div>

          <div className="divide-y divide-[#EBEBEB]">
            {valueGroups.map((grp) => (
              <div key={grp.id} className="py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  {grp.swatchHex && (
                    <span
                      className="w-6 h-6 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: grp.swatchHex }}
                    />
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-[13px] font-semibold text-[#1A1A1A] flex items-center gap-1.5">
                      <span>{grp.groupLabel}</span>
                      <span className="text-xs font-normal text-[#616161]">({grp.filterKey})</span>
                    </div>
                    <div className="text-xs text-[#616161] truncate">
                      Maps: {grp.rawValues.join(', ')}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteGroup(grp.id)}
                  className="p-2 rounded-lg hover:bg-[#EBEBEB] text-[#616161] hover:text-[#C70A24] cursor-pointer shrink-0"
                  title="Delete value group"
                >
                  <PolarisCloseIcon size={14} />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddGroup} className="pt-4 border-t border-[#EBEBEB] space-y-3.5">
            <div className="text-[13px] font-semibold text-[#303030]">Create new value group</div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#303030] mb-1.5">
                  Target facet
                </label>
                <select
                  value={filterKeyForGroup}
                  onChange={(e) => setFilterKeyForGroup(e.target.value)}
                  className="polaris-input w-full px-3 py-1.5 text-xs bg-white"
                >
                  <option value="color">Color Family (Swatch)</option>
                  <option value="size">Size</option>
                  <option value="material">Material</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#303030] mb-1.5">
                  Display label
                </label>
                <input
                  type="text"
                  value={groupLabel}
                  onChange={(e) => setGroupLabel(e.target.value)}
                  placeholder="Eg. Burgundy"
                  className="polaris-input w-full px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-12 gap-3 items-end">
              {filterKeyForGroup === 'color' && (
                <div className="col-span-3">
                  <label className="block text-xs font-medium text-[#303030] mb-1.5">Color</label>
                  <input
                    type="color"
                    value={swatchHex}
                    onChange={(e) => setSwatchHex(e.target.value)}
                    className="w-full h-9 bg-white border border-[#8A8A8A] rounded-lg p-1 cursor-pointer"
                  />
                </div>
              )}
              <div className={filterKeyForGroup === 'color' ? 'col-span-9' : 'col-span-12'}>
                <label className="block text-xs font-medium text-[#303030] mb-1.5">
                  Raw variant values (comma-separated)
                </label>
                <input
                  type="text"
                  value={rawValuesInput}
                  onChange={(e) => setRawValuesInput(e.target.value)}
                  placeholder="Crimson, Oxblood, Maroon"
                  className="polaris-input w-full px-3 py-2 text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              className="polaris-btn-primary w-full py-2 text-[13px] cursor-pointer"
            >
              Save value group
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
