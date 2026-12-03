import React from 'react';
import { Bag, Tag, X } from '@phosphor-icons/react';
import type {
  CatalogProduct,
  ProductRecommendationsResponse,
  ProductVariant,
} from '../../../../shared/types';

interface Props {
  product: CatalogProduct;
  selectedVariant: ProductVariant | null;
  recommendations: ProductRecommendationsResponse | null;
  onSelectVariant: (v: ProductVariant) => void;
  onClose: () => void;
  onOpenRecommendation: (product: CatalogProduct) => void;
  onCompleteOrder: (productIds: string[], total: number, label: string) => void;
}

export const ProductDetailModal: React.FC<Props> = ({
  product,
  selectedVariant,
  recommendations,
  onSelectVariant,
  onClose,
  onOpenRecommendation,
  onCompleteOrder,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#EAEAEA] rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#EAEAEA] pb-4">
          <div>
            <div className="text-xs text-[#787774]">{product.vendor}</div>
            <h2 className="text-2xl sm:text-3xl text-[#111111] mt-0.5">{product.title}</h2>
          </div>
          <button onClick={onClose} className="btn-outline-editorial p-2">
            <X size={16} weight="bold" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-5">
            <img
              src={product.imageUrl}
              alt={product.title}
              className="w-full h-72 object-cover rounded-lg border border-[#EAEAEA]"
            />
          </div>

          <div className="md:col-span-7 space-y-5">
            <p className="text-[13px] text-[#303030] leading-relaxed">{product.description}</p>

            {/* Spec / Metafield Tags */}
            <div className="flex flex-wrap gap-2">
              {Object.entries(product.metafields).map(([k, v]) =>
                v ? (
                  <span
                    key={k}
                    className="px-2.5 py-1 rounded-md bg-[#F4F4F4] border border-[#E3E3E3] text-xs text-[#303030] inline-flex items-center gap-1.5"
                  >
                    <Tag size={12} weight="bold" className="text-[#616161]" />
                    <span>{v}</span>
                  </span>
                ) : null
              )}
            </div>

            {/* Variant Size & Price Selector */}
            <div className="space-y-2.5">
              <div className="text-[13px] font-semibold text-[#303030]">Select Variant SKU</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {product.variants.map((v) => {
                  const isSel = selectedVariant?.id === v.id;
                  const soldOut = v.inventoryQuantity <= 0;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onSelectVariant(v)}
                      className={`px-3.5 py-2.5 rounded-lg border text-left transition cursor-pointer ${
                        isSel
                          ? 'border-[#137333] bg-[#E6F4EA]/70'
                          : 'border-[#E3E3E3] hover:border-[#8A8A8A]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[13px] font-semibold text-[#1A1A1A]">
                        <span className="truncate">{v.title}</span>
                        <span className="shrink-0">${v.price.toFixed(2)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3 text-xs mt-1.5">
                        <span className="text-[#616161] truncate">{v.sku}</span>
                        <span
                          className={
                            soldOut
                              ? 'text-[#C5221F] font-medium whitespace-nowrap'
                              : 'text-[#137333] font-medium whitespace-nowrap'
                          }
                        >
                          {soldOut ? 'Sold out (0)' : `${v.inventoryQuantity} in stock`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedVariant && (
              <button
                type="button"
                disabled={selectedVariant.inventoryQuantity <= 0}
                onClick={() =>
                  onCompleteOrder([product.id], selectedVariant.price, product.title)
                }
                className="polaris-btn-primary w-full py-2.5 text-[13px] inline-flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
              >
                <Bag size={15} weight="bold" />
                {selectedVariant.inventoryQuantity > 0
                  ? `Purchase ${selectedVariant.title} — $${selectedVariant.price.toFixed(2)}`
                  : 'Selected Variant Out of Stock'}
              </button>
            )}
          </div>
        </div>

        {recommendations && recommendations.complementary.length > 0 && (
          <div className="p-5 rounded-lg border border-[#EAEAEA] bg-[#F9F9F8] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#111111]">
                  Pairs Well With (Complementary Cross-Sell)
                </h3>
                <p className="text-xs text-[#787774]">
                  Curated via Search &amp; Discovery Recommendations Engine
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onCompleteOrder(
                    [product.id, ...recommendations.complementary.map((c) => c.product.id)],
                    recommendations.bundleSavingsPrice,
                    `${product.title} + ${recommendations.complementary.length} Complementary Items`
                  )
                }
                className="btn-ink px-4 py-2 text-xs inline-flex items-center gap-2 self-start"
              >
                <Bag size={14} weight="bold" />
                <span>
                  Add Complete Kit (${recommendations.bundleSavingsPrice}{' '}
                  <span className="line-through opacity-65">
                    ${recommendations.bundleTotalPrice}
                  </span>
                  )
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {recommendations.complementary.map((item) => (
                <div
                  key={item.product.id}
                  onClick={() => onOpenRecommendation(item.product)}
                  className="bg-white border border-[#E3E3E3] rounded-lg p-3.5 flex items-center gap-3.5 cursor-pointer hover:border-[#303030] transition"
                >
                  <img
                    src={item.product.imageUrl}
                    alt={item.product.title}
                    className="w-12 h-12 rounded-md object-cover border border-[#EBEBEB] shrink-0"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-[13px] font-medium text-[#005BD3] truncate">
                      {item.product.title}
                    </div>
                    <div className="text-xs font-medium text-[#303030]">
                      ${Math.min(...item.product.variants.map((v) => v.price)).toFixed(2)}
                    </div>
                    <div className="text-[11px] text-[#616161] truncate">{item.reason}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {recommendations && recommendations.related.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#303030]">
              Related Alternatives (
              {recommendations.relatedMode === 'manual_only'
                ? 'Manual Overrides Only'
                : 'Blended Manual + ML Similarity'}
              )
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {recommendations.related.slice(0, 3).map((item) => (
                <div
                  key={item.product.id}
                  onClick={() => onOpenRecommendation(item.product)}
                  className="polaris-card p-3.5 flex items-center gap-3.5 cursor-pointer hover:border-[#303030] transition"
                >
                  <img
                    src={item.product.imageUrl}
                    alt={item.product.title}
                    className="w-12 h-12 rounded-md object-cover border border-[#EBEBEB] shrink-0"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-[13px] font-medium text-[#005BD3] truncate">
                      {item.product.title}
                    </div>
                    <div className="text-xs font-medium text-[#303030]">
                      ${Math.min(...item.product.variants.map((v) => v.price)).toFixed(2)}
                    </div>
                    <div className="text-[11px] text-[#616161] truncate">{item.reason}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
