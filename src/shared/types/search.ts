import type { CatalogProduct, CollectionInfo } from './catalog.js';
import type { FilterDisplayType, FilterSourceType, StoreSettings } from './discovery.js';

export interface ActiveFiltersPayload {
  inStockOnly?: boolean;
  minPrice?: number;
  maxPrice?: number;
  selections?: Record<string, string[]>;
}

export type SortOption =
  | 'relevance'
  | 'best_selling'
  | 'price_asc'
  | 'price_desc'
  | 'rating_desc';

export interface SearchRequest {
  query?: string;
  collectionHandle?: string;
  filters?: ActiveFiltersPayload;
  sort?: SortOption;
  page?: number;
  pageSize?: number;
}

export interface FacetBucket {
  value: string;
  label: string;
  count: number;
  swatchHex?: string | null;
  groupedRawValues?: string[];
}

export interface FacetGroup {
  key: string;
  label: string;
  displayType: FilterDisplayType;
  sourceType: FilterSourceType;
  buckets: FacetBucket[];
  minBound?: number;
  maxBound?: number;
}

export interface ScoredProductHit {
  product: CatalogProduct;
  score: number;
  matchedSku?: string | null;
  matchType: 'exact_sku' | 'pinned_boost' | 'lexical_typo' | 'semantic_concept' | 'browse';
  isPinned: boolean;
  isBuried: boolean;
  inStockForActiveFilter: boolean;
  matchingVariantsCount: number;
  minVariantPrice: number;
  maxVariantPrice: number;
}

export interface SearchResponse {
  hits: ScoredProductHit[];
  totalHits: number;
  facets: FacetGroup[];
  redirectUrl: string | null;
  expandedTerms: string[];
  correctedQuery: string | null;
  latencyMs: number;
  engineProvider: 'embedded-hybrid' | 'typesense-cluster';
  appliedSettings: StoreSettings;
}

export interface PredictiveSearchResponse {
  products: ScoredProductHit[];
  collections: CollectionInfo[];
  popularQueries: string[];
  redirectUrl: string | null;
  expandedTerms: string[];
  latencyMs: number;
}

export interface RecommendedProductItem {
  product: CatalogProduct;
  source: 'manual_pin' | 'co_purchase' | 'content_similarity';
  score: number;
  reason: string;
}

export interface ProductRecommendationsResponse {
  productId: string;
  relatedMode: 'auto_and_manual' | 'manual_only';
  related: RecommendedProductItem[];
  complementary: RecommendedProductItem[];
  bundleTotalPrice: number;
  bundleSavingsPrice: number;
}

export interface TopQueryMetric {
  query: string;
  searches: number;
  clicks: number;
  ctr: number;
  avgResults: number;
}

export interface ZeroResultQueryMetric {
  query: string;
  searches: number;
  lastSearchedAt: string;
}

export interface FilterUsageMetric {
  filterKey: string;
  filterValue: string;
  usageCount: number;
}

export interface AnalyticsOverview {
  totalSearches: number;
  searchCtr: number;
  zeroResultSearches: number;
  zeroResultRate: number;
  recommendationClicks: number;
  attributedRevenue: number;
  attributedOrders: number;
  averageOrderValue: number;
  topQueries: TopQueryMetric[];
  zeroResultQueries: ZeroResultQueryMetric[];
  topFilters: FilterUsageMetric[];
}

export interface SyncStatusResponse {
  engineProvider: 'embedded-hybrid' | 'typesense-cluster';
  indexedProducts: number;
  indexedVariants: number;
  lastSyncedAt: string;
  shopifyShopDomain: string;
  liveShopifyConnected: boolean;
  recentWebhookEvents: Array<{
    id: string;
    topic: string;
    summary: string;
    verifiedHmac: boolean;
    processedAt: string;
  }>;
}
