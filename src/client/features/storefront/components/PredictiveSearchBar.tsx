import React, { useEffect, useRef } from 'react';
import {
  PolarisCloseIcon,
  PolarisSearchIcon,
} from '../../../components/PolarisIcons';
import type { CatalogProduct, PredictiveSearchResponse } from '../../../../shared/types';

interface Props {
  query: string;
  predictive: PredictiveSearchResponse | null;
  dropdownOpen: boolean;
  onQueryChange: (q: string) => void;
  onDropdownOpenChange: (open: boolean) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClear: () => void;
  onSelectProduct: (product: CatalogProduct) => void;
  onSelectPopularQuery: (q: string) => void;
  onSelectCollection: (handle: string) => void;
}

export const PredictiveSearchBar: React.FC<Props> = ({
  query,
  predictive,
  dropdownOpen,
  onQueryChange,
  onDropdownOpenChange,
  onSubmit,
  onClear,
  onSelectProduct,
  onSelectPopularQuery,
  onSelectCollection,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        onDropdownOpenChange(true);
      } else if (e.key === 'Escape') {
        onDropdownOpenChange(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDropdownOpenChange]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onDropdownOpenChange(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [onDropdownOpenChange]);

  return (
    <div ref={containerRef} className="relative w-full lg:w-[480px]">
      <form onSubmit={onSubmit} className="relative flex items-center">
        <PolarisSearchIcon
          size={16}
          className="absolute left-3.5 text-[#616161] pointer-events-none"
        />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => onDropdownOpenChange(true)}
          onChange={(e) => {
            onQueryChange(e.target.value);
            onDropdownOpenChange(true);
          }}
          placeholder="Search gear, SKUs, or concepts..."
          className="polaris-input w-full pl-10 pr-36 py-2.5 text-sm"
        />
        <div className="absolute right-2.5 flex items-center gap-1.5">
          {query ? (
            <button
              type="button"
              onClick={onClear}
              className="p-1 text-[#616161] hover:text-[#1A1A1A] cursor-pointer"
            >
              <PolarisCloseIcon size={14} />
            </button>
          ) : (
            <span className="hidden sm:inline-flex items-center gap-1">
              <kbd className="kbd-key">Ctrl</kbd>
              <kbd className="kbd-key">K</kbd>
            </span>
          )}
          <button type="submit" className="polaris-btn-primary px-3 py-1 text-xs cursor-pointer">
            Search
          </button>
        </div>
      </form>

      {dropdownOpen && predictive && (
        <div className="absolute z-40 left-0 right-0 mt-2 bg-white border border-[#E6E8EE] rounded-xl p-4 space-y-4 shadow-[0_12px_32px_rgba(15,23,42,0.1)]">
          <div className="flex items-center justify-between text-[11px] text-[#64748B] border-b border-[#F1F5F9] pb-2.5">
            <span className="font-semibold text-[#475569]">Instant Predictive Index</span>
            <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] font-semibold">
              {predictive.latencyMs} ms
            </span>
          </div>

          {predictive.redirectUrl && (
            <div className="p-3 rounded-lg bg-[#E1F3FE] text-[#1F6C9F] text-xs flex items-center justify-between">
              <span className="font-medium">
                Direct Page Match:{' '}
                <code className="font-mono-tech">{predictive.redirectUrl}</code>
              </span>
              <span className="font-mono-tech">-&gt;</span>
            </div>
          )}

          {predictive.expandedTerms.length > 0 && (
            <div className="text-[11px] text-[#787774]">
              Expanded synonyms:{' '}
              <span className="font-mono-tech text-[#111111]">
                {predictive.expandedTerms.join(', ')}
              </span>
            </div>
          )}

          {predictive.products.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wider font-semibold text-[#787774] mb-2">
                Products
              </div>
              <div className="divide-y divide-[#EAEAEA]">
                {predictive.products.map((hit) => (
                  <button
                    key={hit.product.id}
                    type="button"
                    onClick={() => onSelectProduct(hit.product)}
                    className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-[#F9F9F8] px-1.5 rounded"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={hit.product.imageUrl}
                        alt={hit.product.title}
                        className="w-9 h-9 rounded object-cover border border-[#EAEAEA] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#111111] truncate">
                          {hit.product.title}
                        </div>
                        <div className="text-[11px] text-[#787774] flex items-center gap-2">
                          <span>{hit.product.vendor}</span>
                          {hit.matchedSku && (
                            <span className="font-mono-tech text-[10px] px-1.5 py-0.2 bg-[#E1F3FE] text-[#1F6C9F] rounded">
                              SKU: {hit.matchedSku}
                            </span>
                          )}
                          {hit.isPinned && (
                            <span className="font-mono-tech text-[10px] px-1.5 py-0.2 bg-[#FBF3DB] text-[#956400] rounded">
                              BOOSTED
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tech text-xs font-medium text-[#111111] shrink-0">
                      ${hit.minVariantPrice}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#EAEAEA]">
            <div>
              <div className="text-[10px] uppercase tracking-wider font-semibold text-[#787774] mb-1.5">
                Popular Suggestions
              </div>
              <div className="flex flex-wrap gap-1.5">
                {predictive.popularQueries.map((pq) => (
                  <button
                    key={pq}
                    type="button"
                    onClick={() => onSelectPopularQuery(pq)}
                    className="px-2 py-0.5 rounded bg-[#F7F6F3] border border-[#EAEAEA] text-[11px] hover:border-[#111111]"
                  >
                    {pq}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider font-semibold text-[#787774] mb-1.5">
                Collections
              </div>
              <div className="flex flex-wrap gap-1.5">
                {predictive.collections.map((c) => (
                  <button
                    key={c.handle}
                    type="button"
                    onClick={() => onSelectCollection(c.handle)}
                    className="px-2 py-0.5 rounded bg-[#F7F6F3] border border-[#EAEAEA] text-[11px] hover:border-[#111111]"
                  >
                    {c.title}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
