import type {
  AnalyticsOverview,
  CatalogProduct,
  CollectionInfo,
  FilterDefinition,
  FilterValueGroup,
  MerchandisingRule,
  PredictiveSearchResponse,
  ProductRecommendationsResponse,
  ProductVariant,
  RecommendationRule,
  SearchRedirect,
  SearchRequest,
  SearchResponse,
  StoreSettings,
  SyncStatusResponse,
  SynonymGroup,
} from '../../shared/types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error((errBody as { error?: string }).error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  // Storefront
  getCollections: () => requestJson<CollectionInfo[]>('/api/storefront/collections'),
  searchStorefront: (payload: SearchRequest & { recordAnalytics?: boolean }) =>
    requestJson<SearchResponse>('/api/storefront/search', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  predictiveSearch: (q: string) =>
    requestJson<PredictiveSearchResponse>(`/api/storefront/predictive-search?q=${encodeURIComponent(q)}`),
  getProduct: (idOrHandle: string) =>
    requestJson<CatalogProduct>(`/api/storefront/products/${encodeURIComponent(idOrHandle)}`),
  getRecommendations: (idOrHandle: string) =>
    requestJson<ProductRecommendationsResponse>(
      `/api/storefront/recommendations/${encodeURIComponent(idOrHandle)}`
    ),
  sendTelemetry: (payload: Record<string, unknown>) =>
    requestJson<{ recorded: boolean }>('/api/storefront/telemetry', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin
  getAnalytics: () => requestJson<AnalyticsOverview>('/api/admin/analytics'),
  getAdminProducts: () => requestJson<CatalogProduct[]>('/api/admin/products'),
  updateProductImage: (productId: string, imageUrl: string) =>
    requestJson<CatalogProduct>(`/api/admin/products/${encodeURIComponent(productId)}/image`, {
      method: 'PATCH',
      body: JSON.stringify({ imageUrl }),
    }),
  updateVariantInventory: (sku: string, inventoryQuantity: number) =>
    requestJson<ProductVariant>(`/api/admin/variants/${encodeURIComponent(sku)}/inventory`, {
      method: 'PATCH',
      body: JSON.stringify({ inventoryQuantity }),
    }),
  getFilters: () => requestJson<FilterDefinition[]>('/api/admin/filters'),
  saveFilters: (defs: FilterDefinition[]) =>
    requestJson<FilterDefinition[]>('/api/admin/filters', {
      method: 'PUT',
      body: JSON.stringify(defs),
    }),
  getFilterGroups: () => requestJson<FilterValueGroup[]>('/api/admin/filter-groups'),
  saveFilterGroup: (group: Omit<FilterValueGroup, 'id'> & { id?: string }) =>
    requestJson<FilterValueGroup[]>('/api/admin/filter-groups', {
      method: 'POST',
      body: JSON.stringify(group),
    }),
  deleteFilterGroup: (id: string) =>
    requestJson<FilterValueGroup[]>(`/api/admin/filter-groups/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  getMerchandisingRules: () => requestJson<MerchandisingRule[]>('/api/admin/merchandising'),
  saveMerchandisingRule: (rule: Omit<MerchandisingRule, 'id'> & { id?: string }) =>
    requestJson<MerchandisingRule[]>('/api/admin/merchandising', {
      method: 'POST',
      body: JSON.stringify(rule),
    }),
  deleteMerchandisingRule: (id: string) =>
    requestJson<MerchandisingRule[]>(`/api/admin/merchandising/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  getSynonyms: () => requestJson<SynonymGroup[]>('/api/admin/synonyms'),
  saveSynonym: (syn: Omit<SynonymGroup, 'id'> & { id?: string }) =>
    requestJson<SynonymGroup[]>('/api/admin/synonyms', {
      method: 'POST',
      body: JSON.stringify(syn),
    }),
  deleteSynonym: (id: string) =>
    requestJson<SynonymGroup[]>(`/api/admin/synonyms/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  getRedirects: () => requestJson<SearchRedirect[]>('/api/admin/redirects'),
  saveRedirect: (red: Omit<SearchRedirect, 'id'> & { id?: string }) =>
    requestJson<SearchRedirect[]>('/api/admin/redirects', {
      method: 'POST',
      body: JSON.stringify(red),
    }),
  deleteRedirect: (id: string) =>
    requestJson<SearchRedirect[]>(`/api/admin/redirects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  getRecommendationRules: () => requestJson<RecommendationRule[]>('/api/admin/recommendations'),
  saveRecommendationRule: (rule: RecommendationRule) =>
    requestJson<RecommendationRule>(`/api/admin/recommendations/${encodeURIComponent(rule.productId)}`, {
      method: 'PUT',
      body: JSON.stringify(rule),
    }),
  getShopifyMetafieldsPreview: (productId: string) =>
    requestJson<Record<string, unknown>>(`/api/admin/metafields/${encodeURIComponent(productId)}`),
  getSettings: () => requestJson<StoreSettings>('/api/admin/settings'),
  updateSettings: (patch: Partial<StoreSettings>) =>
    requestJson<StoreSettings>('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  getSyncStatus: () => requestJson<SyncStatusResponse>('/api/admin/sync/status'),
  getEmisellManifest: () =>
    requestJson<{
      apiBaseUrl: string;
      hasAccessToken: boolean;
      tunnelPublicUrl: string | null;
      requiredScopes: string[];
      grantedScopes: string[];
      missingScopes: string[];
      endpoints: { products: string; productDetail: string; inventory: string };
    }>('/api/admin/sync/emisell-manifest'),
  pullFromEmisell: (payload: { baseUrl?: string; accessToken?: string }) =>
    requestJson<{
      result: {
        syncedProducts: number;
        syncedVariants: number;
        imagesUpdated: number;
        sourceUrl: string;
        syncedAt: string;
      };
      status: SyncStatusResponse;
    }>('/api/admin/sync/emisell', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  runFullSync: () =>
    requestJson<{
      result: { products: number; variants: number; mode: string; lastSyncedAt: string };
      status: SyncStatusResponse;
    }>('/api/admin/sync/run', { method: 'POST' }),
  getJsonlPreview: () =>
    requestJson<{ graphqlMutation: string; jsonlPreview: string }>('/api/admin/sync/jsonl-preview'),
  simulateWebhook: (topic: string, payload: Record<string, unknown>) =>
    requestJson<{
      ok: boolean;
      summary: string;
      generatedHmac: string;
      status: SyncStatusResponse;
    }>('/api/admin/sync/simulate-webhook', {
      method: 'POST',
      body: JSON.stringify({ topic, payload }),
    }),
  getMonitorLogs: () =>
    requestJson<{
      ngrok: {
        online: boolean;
        tunnels: Array<{ name: string; publicUrl: string; addr: string; proto: string }>;
        requests: Array<{
          id: string;
          method: string;
          uri: string;
          status: number;
          durationMs: number;
          startedAt: string;
        }>;
        error?: string;
      };
      errors: {
        runtimeErrors: Array<{
          id: string;
          timestamp: string;
          method: string;
          path: string;
          status: number;
          code: string;
          message: string;
        }>;
        deadLetters: Array<{ id: string; jobName: string; error: string; failedAt: string }>;
      };
    }>('/api/admin/monitor/logs'),
  clearErrorLogs: () =>
    requestJson<{ cleared: boolean }>('/api/admin/monitor/logs', { method: 'DELETE' }),
};
