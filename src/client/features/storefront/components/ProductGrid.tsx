import React from 'react';
import { PushPin, Sparkle, Star, X } from '@phosphor-icons/react';
import type { CatalogProduct, SearchResponse, SortOption } from '../../../../shared/types';

interface Props {
  searchRes: SearchResponse | null;
  submittedQuery: string;
  sort: SortOption;
  activePills: Array<{ key: string; val: string }>;
  onSortChange: (sort: SortOption) => void;
  onRemovePill: (key: string, val: string) => void;
  onResetAll: () => void;
  onSelectProduct: (product: CatalogProduct) => void;
}

export const ProductGrid: React.FC<Props> = ({
  searchRes,
  submittedQuery,
  sort,
  activePills,
  onSortChange,
  onRemovePill,
  onResetAll,
  onSelectProduct,
}) => {
  return (
    <div className="lg:col-span-9 space-y-4">
      <div className="card-editorial px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-[#0F172A]">
            {searchRes?.totalHits ?? 0}{' '}
            {(searchRes?.totalHits ?? 0) === 1 ? 'Product' : 'Products'}
          </span>
          {searchRes && (
            <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] text-[11px] font-semibold">
              {searchRes.latencyMs} ms · {searchRes.engineProvider}
            </span>
          )}
          {searchRes?.correctedQuery && (
            <span className="px-2.5 py-0.5 rounded-md bg-[#FEF3C7] text-[#B45309] text-[11px] font-medium">
              Auto-corrected typo to <strong>"{searchRes.correctedQuery}"</strong>
            </span>
          )}
          {searchRes && searchRes.expandedTerms.length > 0 && (
            <span className="px-2.5 py-0.5 rounded-md bg-[#EFF6FF] text-[#1D4ED8] text-[11px] font-medium">
              Synonyms: {searchRes.expandedTerms.slice(0, 4).join(', ')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-[#64748B]">Sort:</label>
          <select
            value={sort}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            className="polaris-input px-2.5 py-1.5 text-xs font-medium text-[#0F172A]"
          >
            <option value="relevance">Featured / Search Relevance</option>
            <option value="best_selling">Best Selling</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating_desc">Highest Rated</option>
          </select>
        </div>
      </div>

      {activePills.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {activePills.map((p) => (
            <button
              key={`${p.key}-${p.val}`}
              onClick={() => onRemovePill(p.key, p.val)}
              className="px-2.5 py-1 rounded-full bg-white border border-[#EAEAEA] text-xs inline-flex items-center gap-1.5 hover:border-[#111111]"
            >
              <span className="text-[#787774]">{p.key.replace('metafield.', '')}:</span>
              <span className="font-medium text-[#111111]">{p.val}</span>
              <X size={12} weight="bold" />
            </button>
          ))}
        </div>
      )}

      {searchRes && searchRes.hits.length === 0 ? (
        <div className="card-editorial p-12 text-center space-y-3">
          <div className="text-lg font-semibold text-[#111111]">
            Zero matching products for "{submittedQuery || 'selected filters'}"
          </div>
          <p className="text-xs text-[#787774] max-w-md mx-auto">
            This zero-result search has been logged in the Merchant Analytics dashboard so your team can map a synonym group or configure a keyword redirect.
          </p>
          <button onClick={onResetAll} className="btn-ink px-4 py-2 text-xs">
            Reset Search &amp; Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {searchRes?.hits.map((hit) => (
            <div
              key={hit.product.id}
              onClick={() => onSelectProduct(hit.product)}
              className="card-editorial overflow-hidden flex flex-col justify-between cursor-pointer group"
            >
              <div>
                <div className="relative h-56 bg-[#F7F6F3] overflow-hidden border-b border-[#EAEAEA]">
                  <img
                    src={hit.product.imageUrl}
                    alt={hit.product.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition duration-300"
                  />
                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    {hit.isPinned && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] bg-[#FBF3DB] text-[#956400] font-medium inline-flex items-center gap-1">
                        <PushPin size={11} weight="fill" />
                        Pinned Boost
                      </span>
                    )}
                    {hit.matchType === 'exact_sku' && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] bg-[#E1F3FE] text-[#1F6C9F] font-medium">
                        SKU: {hit.matchedSku}
                      </span>
                    )}
                    {hit.matchType === 'semantic_concept' && submittedQuery && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] bg-[#E1F3FE] text-[#1F6C9F] font-medium inline-flex items-center gap-1">
                        <Sparkle size={11} weight="fill" />
                        Semantic Match
                      </span>
                    )}
                    {hit.isBuried && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] bg-[#FDEBEC] text-[#9F2F2D] font-medium">
                        Demoted
                      </span>
                    )}
                    {!hit.inStockForActiveFilter && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] bg-[#FDEBEC] text-[#9F2F2D] font-medium">
                        Sold Out
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#616161]">
                    <span className="truncate">{hit.product.vendor}</span>
                    <span className="inline-flex items-center gap-1 text-[#303030] font-medium shrink-0">
                      <Star size={12} weight="fill" className="text-[#956400]" />
                      {hit.product.rating} ({hit.product.reviewCount})
                    </span>
                  </div>
                  <h3 className="text-[14px] font-semibold text-[#1A1A1A] leading-snug">
                    {hit.product.title}
                  </h3>
                  <p className="text-xs text-[#616161] leading-relaxed line-clamp-2">
                    {hit.product.description}
                  </p>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-[#EBEBEB] flex items-center justify-between gap-3">
                <div className="text-[14px] font-semibold text-[#1A1A1A]">
                  ${hit.minVariantPrice.toFixed(2)}
                  {hit.maxVariantPrice > hit.minVariantPrice
                    ? ` – $${hit.maxVariantPrice.toFixed(2)}`
                    : ''}
                </div>
                <span className="text-xs text-[#616161] whitespace-nowrap">
                  {hit.matchingVariantsCount} matching{' '}
                  {hit.matchingVariantsCount === 1 ? 'variant' : 'variants'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
