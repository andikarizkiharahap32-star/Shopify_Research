import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Check, LinkSimple } from '@phosphor-icons/react';
import { api } from '../../../lib/api';
import { PolarisBackArrowIcon, PolarisDragIcon } from '../../../components/PolarisIcons';
import type {
  CatalogProduct,
  ProductRecommendationsResponse,
  RecommendationRule,
} from '../../../../shared/types';

interface Props {
  products: CatalogProduct[];
  rules: RecommendationRule[];
  initialProductId?: string | null;
  onBackToOverview: () => void;
  onSaveRule: (rule: RecommendationRule) => Promise<void>;
  onUpdateProductImage: (productId: string, imageUrl: string) => Promise<void>;
}

function getMinPrice(product: CatalogProduct): number {
  return Math.min(...product.variants.map((v) => v.price));
}

function reorderList<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || toIndex >= items.length) {
    return items;
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export const AdminRecommendationsTab: React.FC<Props> = ({
  products,
  rules,
  initialProductId,
  onBackToOverview,
  onSaveRule,
  onUpdateProductImage,
}) => {
  const [selectedProductId, setSelectedProductId] = useState(
    initialProductId || products[0]?.id || ''
  );
  const [livePreview, setLivePreview] = useState<ProductRecommendationsResponse | null>(null);

  // Shopify Image Endpoint state
  const [imageEndpointInput, setImageEndpointInput] = useState('');
  const [savingImage, setSavingImage] = useState(false);
  const [imageFeedback, setImageFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Drag-and-drop state for Complementary & Related lists
  const [dragCompIndex, setDragCompIndex] = useState<number | null>(null);
  const [overCompIndex, setOverCompIndex] = useState<number | null>(null);
  const [dragRelIndex, setDragRelIndex] = useState<number | null>(null);
  const [overRelIndex, setOverRelIndex] = useState<number | null>(null);

  useEffect(() => {
    if (initialProductId) {
      setSelectedProductId(initialProductId);
    } else if (!selectedProductId && products[0]?.id) {
      setSelectedProductId(products[0].id);
    }
  }, [initialProductId, products, selectedProductId]);

  const activeProduct = products.find((p) => p.id === selectedProductId) ?? products[0];

  useEffect(() => {
    if (activeProduct) {
      setImageEndpointInput(activeProduct.imageUrl);
      setImageFeedback(null);
    }
  }, [activeProduct?.id, activeProduct?.imageUrl]);

  useEffect(() => {
    if (!selectedProductId) return;
    let active = true;
    api.getRecommendations(selectedProductId).then((recRes) => {
      if (!active) return;
      setLivePreview(recRes);
    });
    return () => {
      active = false;
    };
  }, [selectedProductId, rules]);

  const productById = new Map(products.map((p) => [p.id, p]));

  const currentRule: RecommendationRule = rules.find((r) => r.productId === selectedProductId) ?? {
    productId: selectedProductId,
    relatedMode: 'auto_and_manual',
    relatedProductIds: [],
    complementaryProductIds: [],
  };

  if (!activeProduct) {
    return (
      <div className="polaris-card p-6 text-[14px] text-[#64748B]">
        No products available.
      </div>
    );
  }

  // Complementary items
  const displayComplementaryProducts: CatalogProduct[] = [];
  const addedCompIds = new Set<string>();
  for (const id of currentRule.complementaryProductIds) {
    const p = productById.get(id);
    if (p) {
      addedCompIds.add(p.id);
      displayComplementaryProducts.push(p);
    }
  }
  if (displayComplementaryProducts.length === 0 && livePreview) {
    for (const item of livePreview.complementary) {
      if (!addedCompIds.has(item.product.id)) {
        addedCompIds.add(item.product.id);
        displayComplementaryProducts.push(item.product);
      }
    }
  }

  // Related items
  const displayRelatedItems: Array<{
    product: CatalogProduct;
    isAuto: boolean;
    reason?: string;
  }> = [];
  const addedRelIds = new Set<string>();
  for (const id of currentRule.relatedProductIds) {
    const p = productById.get(id);
    if (p) {
      addedRelIds.add(p.id);
      displayRelatedItems.push({ product: p, isAuto: false });
    }
  }
  if (livePreview && currentRule.relatedMode === 'auto_and_manual') {
    for (const item of livePreview.related) {
      if (!addedRelIds.has(item.product.id)) {
        addedRelIds.add(item.product.id);
        displayRelatedItems.push({
          product: item.product,
          isAuto: true,
          reason: item.reason,
        });
      }
    }
  }

  const handleSaveImageEndpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = imageEndpointInput.trim();
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      setImageFeedback({
        type: 'error',
        text: 'Masukkan URL endpoint gambar Shopify/CDN yang valid (diawali http:// atau https://).',
      });
      return;
    }

    setSavingImage(true);
    setImageFeedback(null);
    try {
      await onUpdateProductImage(activeProduct.id, trimmed);
      setImageFeedback({
        type: 'success',
        text: 'Endpoint gambar Shopify berhasil disimpan ke backend & langsung diterapkan.',
      });
    } catch (err) {
      setImageFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan endpoint gambar.',
      });
    } finally {
      setSavingImage(false);
    }
  };

  const reorderComplementary = async (fromIndex: number, toIndex: number) => {
    const visibleIds = displayComplementaryProducts.map((p) => p.id);
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= visibleIds.length) return;
    const nextOrder = reorderList(visibleIds, fromIndex, toIndex);
    await onSaveRule({ ...currentRule, complementaryProductIds: nextOrder });
  };

  const handleDropComplementary = async (targetIndex: number) => {
    if (dragCompIndex === null || dragCompIndex === targetIndex) {
      setDragCompIndex(null);
      setOverCompIndex(null);
      return;
    }
    const from = dragCompIndex;
    setDragCompIndex(null);
    setOverCompIndex(null);
    await reorderComplementary(from, targetIndex);
  };

  const reorderRelated = async (fromIndex: number, toIndex: number) => {
    const visibleIds = displayRelatedItems.map((item) => item.product.id);
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= visibleIds.length) return;
    const nextOrder = reorderList(visibleIds, fromIndex, toIndex);
    await onSaveRule({ ...currentRule, relatedProductIds: nextOrder });
  };

  const handleDropRelated = async (targetIndex: number) => {
    if (dragRelIndex === null || dragRelIndex === targetIndex) {
      setDragRelIndex(null);
      setOverRelIndex(null);
      return;
    }
    const from = dragRelIndex;
    setDragRelIndex(null);
    setOverRelIndex(null);
    await reorderRelated(from, targetIndex);
  };

  return (
    <div className="w-full space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToOverview}
            className="p-2 rounded-lg bg-white border border-[#E6E8EE] hover:bg-[#F8FAFC] text-[#0F172A] transition cursor-pointer"
            title="Back to Overview"
          >
            <PolarisBackArrowIcon size={18} />
          </button>
          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-[#0F172A] leading-tight">
              Edit Pairings &amp; Shopify Image Endpoint
            </h1>
            <p className="text-[13px] text-[#64748B] mt-0.5">
              Tambahkan endpoint gambar asli Shopify dan atur urutan posisi barang rekomendasi.
            </p>
          </div>
        </div>

        <select
          value={selectedProductId}
          onChange={(e) => setSelectedProductId(e.target.value)}
          className="polaris-input px-3.5 py-2 text-[14px] font-medium bg-white"
        >
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </div>

      {/* Card 1: Product Preview + Add Shopify Image Endpoint */}
      <div className="polaris-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <img
            src={activeProduct.imageUrl}
            alt={activeProduct.title}
            referrerPolicy="no-referrer"
            className="w-24 h-24 rounded-xl object-cover border border-[#E6E8EE] shrink-0 bg-[#F8F9FB]"
          />
          <div className="flex-1 min-w-0 space-y-1">
            <div className="text-[17px] font-bold text-[#0F172A]">{activeProduct.title}</div>
            <div className="text-[15px] font-semibold text-[#2563EB]">
              ${getMinPrice(activeProduct).toFixed(2)}
            </div>
            <div className="text-[13px] text-[#64748B]">
              {activeProduct.vendor} · {activeProduct.productType} · ID:{' '}
              <code className="font-mono-tech text-[12px] text-[#334155]">{activeProduct.id}</code>
            </div>
          </div>
        </div>

        {/* Add Endpoint untuk Gambar Shopify Asli */}
        <form
          onSubmit={handleSaveImageEndpoint}
          className="pt-4 border-t border-[#F1F5F9] space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="shopify-image-endpoint"
              className="text-[14px] font-semibold text-[#0F172A] inline-flex items-center gap-2"
            >
              <LinkSimple size={16} weight="bold" className="text-[#2563EB]" />
              <span>Add Shopify Image Endpoint</span>
            </label>
            <span className="font-mono-tech text-[11px] px-2.5 py-1 rounded-md bg-[#F8F9FB] border border-[#E6E8EE] text-[#475569]">
              PATCH /api/admin/products/{activeProduct.id}/image
            </span>
          </div>

          <p className="text-[13px] text-[#64748B]">
            Tempel URL gambar asli dari Shopify CDN atau endpoint Emisell untuk mengganti gambar produk ini secara real-time.
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="shopify-image-endpoint"
              type="url"
              value={imageEndpointInput}
              onChange={(e) => setImageEndpointInput(e.target.value)}
              placeholder="https://cdn.shopify.com/s/files/1/.../product.jpg"
              className="polaris-input flex-1 px-3.5 py-2 text-[14px]"
              required
            />
            <button
              type="submit"
              disabled={savingImage}
              className="polaris-btn-primary px-4 py-2 text-[13px] whitespace-nowrap disabled:opacity-50 cursor-pointer shrink-0"
            >
              {savingImage ? 'Saving Endpoint...' : 'Save Image Endpoint'}
            </button>
          </div>

          {imageFeedback && (
            <div
              className={`px-3.5 py-2.5 rounded-lg text-[13px] font-medium flex items-center gap-2 ${
                imageFeedback.type === 'success'
                  ? 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]'
                  : 'bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]'
              }`}
            >
              {imageFeedback.type === 'success' && <Check size={15} weight="bold" />}
              <span>{imageFeedback.text}</span>
            </div>
          )}
        </form>
      </div>

      {/* Card 2: Reorder Complementary Products */}
      <div className="polaris-card overflow-hidden">
        <div className="px-6 py-4 space-y-1 border-b border-[#E6E8EE]">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">
            Complementary products — Urutan Posisi
          </h2>
          <p className="text-[13px] text-[#64748B]">
            Tarik handle di sebelah kiri atau gunakan tombol panah naik/turun untuk memindahkan posisi barang.
          </p>
        </div>

        <div className="divide-y divide-[#F1F5F9]">
          {displayComplementaryProducts.length === 0 ? (
            <div className="px-6 py-5 text-[14px] text-[#64748B]">
              Belum ada produk complementary untuk produk ini.
            </div>
          ) : (
            displayComplementaryProducts.map((p, index) => {
              const isDropTarget = overCompIndex === index && dragCompIndex !== index;
              return (
                <div
                  key={p.id}
                  draggable
                  onDragStart={() => setDragCompIndex(index)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setOverCompIndex(index);
                  }}
                  onDragLeave={() => setOverCompIndex(null)}
                  onDrop={() => handleDropComplementary(index)}
                  onDragEnd={() => {
                    setDragCompIndex(null);
                    setOverCompIndex(null);
                  }}
                  className={`px-6 py-3.5 flex items-center justify-between gap-4 transition hover:bg-[#F8FAFC] ${
                    dragCompIndex === index ? 'opacity-50 bg-[#F1F5F9]' : ''
                  } ${isDropTarget ? 'border-t-2 border-t-[#2563EB]' : ''}`}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span
                      className="text-[#94A3B8] hover:text-[#0F172A] cursor-grab active:cursor-grabbing shrink-0"
                      title="Drag untuk memindahkan posisi"
                    >
                      <PolarisDragIcon size={22} />
                    </span>
                    <span className="text-[14px] font-semibold text-[#64748B] w-6 shrink-0">
                      #{index + 1}
                    </span>
                    <img
                      src={p.imageUrl}
                      alt={p.title}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-lg object-cover border border-[#E6E8EE] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-[#0F172A] truncate">
                        {p.title}
                      </div>
                      <div className="text-[13px] font-semibold text-[#2563EB]">
                        ${getMinPrice(p).toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => reorderComplementary(index, index - 1)}
                      className="polaris-btn p-2 disabled:opacity-35 cursor-pointer"
                      title="Pindah ke atas"
                      aria-label="Move up"
                    >
                      <ArrowUp size={15} weight="bold" />
                    </button>
                    <button
                      type="button"
                      disabled={index === displayComplementaryProducts.length - 1}
                      onClick={() => reorderComplementary(index, index + 1)}
                      className="polaris-btn p-2 disabled:opacity-35 cursor-pointer"
                      title="Pindah ke bawah"
                      aria-label="Move down"
                    >
                      <ArrowDown size={15} weight="bold" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Card 3: Reorder Related Products */}
      <div className="polaris-card overflow-hidden">
        <div className="px-6 py-4 space-y-1 border-b border-[#E6E8EE]">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">
            Related products — Urutan Posisi
          </h2>
          <p className="text-[13px] text-[#64748B]">
            Tarik handle di sebelah kiri atau gunakan tombol panah naik/turun untuk mengatur urutan tampilan di storefront.
          </p>
        </div>

        <div className="divide-y divide-[#F1F5F9]">
          {displayRelatedItems.length === 0 ? (
            <div className="px-6 py-5 text-[14px] text-[#64748B]">
              Belum ada produk related untuk produk ini.
            </div>
          ) : (
            displayRelatedItems.map(({ product: p, isAuto, reason }, index) => {
              const isDropTarget = overRelIndex === index && dragRelIndex !== index;
              return (
                <div
                  key={p.id}
                  draggable
                  onDragStart={() => setDragRelIndex(index)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setOverRelIndex(index);
                  }}
                  onDragLeave={() => setOverRelIndex(null)}
                  onDrop={() => handleDropRelated(index)}
                  onDragEnd={() => {
                    setDragRelIndex(null);
                    setOverRelIndex(null);
                  }}
                  className={`px-6 py-3.5 flex items-center justify-between gap-4 transition hover:bg-[#F8FAFC] ${
                    dragRelIndex === index ? 'opacity-50 bg-[#F1F5F9]' : ''
                  } ${isDropTarget ? 'border-t-2 border-t-[#2563EB]' : ''}`}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span
                      className="text-[#94A3B8] hover:text-[#0F172A] cursor-grab active:cursor-grabbing shrink-0"
                      title="Drag untuk memindahkan posisi"
                    >
                      <PolarisDragIcon size={22} />
                    </span>
                    <span className="text-[14px] font-semibold text-[#64748B] w-6 shrink-0">
                      #{index + 1}
                    </span>
                    <img
                      src={p.imageUrl}
                      alt={p.title}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-lg object-cover border border-[#E6E8EE] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-semibold text-[#0F172A] truncate">
                          {p.title}
                        </span>
                        {isAuto && (
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1D4ED8] font-medium shrink-0">
                            Auto ML
                          </span>
                        )}
                      </div>
                      <div className="text-[13px] font-semibold text-[#2563EB]">
                        ${getMinPrice(p).toFixed(2)}
                      </div>
                      {reason && <div className="text-[12px] text-[#64748B]">{reason}</div>}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => reorderRelated(index, index - 1)}
                      className="polaris-btn p-2 disabled:opacity-35 cursor-pointer"
                      title="Pindah ke atas"
                      aria-label="Move up"
                    >
                      <ArrowUp size={15} weight="bold" />
                    </button>
                    <button
                      type="button"
                      disabled={index === displayRelatedItems.length - 1}
                      onClick={() => reorderRelated(index, index + 1)}
                      className="polaris-btn p-2 disabled:opacity-35 cursor-pointer"
                      title="Pindah ke bawah"
                      aria-label="Move down"
                    >
                      <ArrowDown size={15} weight="bold" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
