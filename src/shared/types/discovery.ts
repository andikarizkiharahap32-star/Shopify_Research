export type FilterSourceType = 'standard' | 'variant_option' | 'metafield';
export type FilterDisplayType = 'checkbox' | 'color_swatch' | 'price_range' | 'boolean';

export interface FilterDefinition {
  id: string;
  key: string;
  label: string;
  sourceType: FilterSourceType;
  displayType: FilterDisplayType;
  position: number;
  enabled: boolean;
  collectionHandles: string[];
}

export interface FilterValueGroup {
  id: string;
  filterKey: string;
  groupLabel: string;
  swatchHex: string | null;
  rawValues: string[];
}

export interface MerchandisingRule {
  id: string;
  name: string;
  queries: string[];
  pinnedProductIds: string[];
  buriedProductIds: string[];
  active: boolean;
}

export interface SynonymGroup {
  id: string;
  type: 'bidirectional' | 'one_way';
  sourceTerm: string | null;
  terms: string[];
  active: boolean;
}

export interface SearchRedirect {
  id: string;
  triggerQueries: string[];
  targetUrl: string;
  description: string;
  active: boolean;
}

export interface RecommendationRule {
  productId: string;
  relatedMode: 'auto_and_manual' | 'manual_only';
  relatedProductIds: string[];
  complementaryProductIds: string[];
}

export interface StoreSettings {
  variantLevelStockAccuracy: boolean;
  hideOutOfStockProducts: boolean;
  demoteOutOfStockInSearch: boolean;
  exactSkuPriority: boolean;
  semanticHybridSearch: boolean;
  emptyFilterBehavior: 'hide' | 'bottom' | 'show';
}
