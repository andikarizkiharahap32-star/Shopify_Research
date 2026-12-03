import { getDb } from '../database/connection.js';
import { catalogRepo } from '../database/repository.js';
import type {
  CatalogProduct,
  ProductRecommendationsResponse,
  RecommendedProductItem,
} from '../../shared/types/index.js';

function computeContentSimilarity(a: CatalogProduct, b: CatalogProduct): number {
  let score = 0;
  if (a.productType === b.productType) score += 0.38;
  if (a.vendor === b.vendor) score += 0.14;

  const sharedCollections = a.collections.filter((c) => b.collections.includes(c)).length;
  score += Math.min(0.24, sharedCollections * 0.14);

  const sharedTags = a.tags.filter((t) => b.tags.includes(t)).length;
  score += Math.min(0.24, sharedTags * 0.08);

  if (a.metafields.season && a.metafields.season === b.metafields.season) {
    score += 0.08;
  }
  return Number(Math.min(0.98, score).toFixed(2));
}

export class RecommendationService {
  private computeCoPurchaseCounts(targetProductId: string): Map<string, number> {
    const db = getDb();
    const rows = db.prepare('SELECT product_ids_json FROM historical_orders').all() as Array<{
      product_ids_json: string;
    }>;

    const counts = new Map<string, number>();
    for (const row of rows) {
      const ids = JSON.parse(row.product_ids_json) as string[];
      if (!ids.includes(targetProductId)) continue;
      for (const otherId of ids) {
        if (otherId !== targetProductId) {
          counts.set(otherId, (counts.get(otherId) ?? 0) + 1);
        }
      }
    }
    return counts;
  }

  getRecommendations(productIdOrHandle: string): ProductRecommendationsResponse | null {
    const target = catalogRepo.getProductByIdOrHandle(productIdOrHandle);
    if (!target) return null;

    const allProducts = catalogRepo.getAllProducts().filter((p) => p.id !== target.id);
    const productById = new Map(allProducts.map((p) => [p.id, p]));
    const rule = catalogRepo.getRecommendationRuleForProduct(target.id);
    const coPurchaseMap = this.computeCoPurchaseCounts(target.id);

    // 1. Related Products (Manual overrides + Algorithmic similarity/co-purchase)
    const relatedItems: RecommendedProductItem[] = [];
    const usedRelatedIds = new Set<string>();

    for (const manualId of rule.relatedProductIds) {
      const p = productById.get(manualId);
      if (!p) continue;
      usedRelatedIds.add(p.id);
      relatedItems.push({
        product: p,
        source: 'manual_pin',
        score: 1.0,
        reason: 'Merchant pinned override',
      });
    }

    if (rule.relatedMode === 'auto_and_manual') {
      const autoCandidates: RecommendedProductItem[] = [];
      for (const candidate of allProducts) {
        if (usedRelatedIds.has(candidate.id)) continue;
        const hasStock = candidate.variants.some((v) => v.inventoryQuantity > 0);
        if (!hasStock) continue;

        const sim = computeContentSimilarity(target, candidate);
        const coPurchases = coPurchaseMap.get(candidate.id) ?? 0;
        const blendedScore = Number(Math.min(0.99, sim * 0.7 + Math.min(0.3, coPurchases * 0.1)).toFixed(2));

        if (blendedScore >= 0.15) {
          autoCandidates.push({
            product: candidate,
            source: coPurchases >= 2 && sim < 0.35 ? 'co_purchase' : 'content_similarity',
            score: blendedScore,
            reason:
              coPurchases > 0
                ? `Co-purchased ${coPurchases}x + ${Math.round(sim * 100)}% attribute match`
                : `${Math.round(sim * 100)}% category & tag similarity`,
          });
        }
      }

      autoCandidates.sort((a, b) => b.score - a.score || b.product.salesCount - a.product.salesCount);
      relatedItems.push(...autoCandidates.slice(0, Math.max(0, 4 - relatedItems.length)));
    }

    // 2. Complementary Products ("Pairs well with" / Cross-sell bundle)
    const complementaryItems: RecommendedProductItem[] = [];
    const usedCompIds = new Set<string>();

    for (const compId of rule.complementaryProductIds) {
      const p = productById.get(compId);
      if (!p) continue;
      usedCompIds.add(p.id);
      complementaryItems.push({
        product: p,
        source: 'manual_pin',
        score: 1.0,
        reason: 'Curated complementary pairing',
      });
    }

    // Fill complementary fallback from cross-category co-purchases if fewer than 2 manual items exist
    if (complementaryItems.length < 2) {
      const coCandidates = allProducts
        .filter(
          (p) =>
            !usedCompIds.has(p.id) &&
            p.productType !== target.productType &&
            p.variants.some((v) => v.inventoryQuantity > 0)
        )
        .map((p) => ({
          product: p,
          coCount: coPurchaseMap.get(p.id) ?? 0,
        }))
        .sort((a, b) => b.coCount - a.coCount || b.product.salesCount - a.product.salesCount);

      for (const item of coCandidates.slice(0, 3 - complementaryItems.length)) {
        complementaryItems.push({
          product: item.product,
          source: 'co_purchase',
          score: Number(Math.min(0.95, 0.55 + item.coCount * 0.12).toFixed(2)),
          reason:
            item.coCount > 0
              ? `Frequently bought together (${item.coCount} orders)`
              : 'Cross-category gear pairing',
        });
      }
    }

    const baseTargetPrice = Math.min(...target.variants.map((v) => v.price));
    const compSum = complementaryItems.reduce(
      (acc, item) => acc + Math.min(...item.product.variants.map((v) => v.price)),
      0
    );
    const bundleTotalPrice = baseTargetPrice + compSum;

    return {
      productId: target.id,
      relatedMode: rule.relatedMode,
      related: relatedItems.slice(0, 6),
      complementary: complementaryItems.slice(0, 4),
      bundleTotalPrice,
      bundleSavingsPrice: Math.round(bundleTotalPrice * 0.92),
    };
  }
}

export const recommendationService = new RecommendationService();
