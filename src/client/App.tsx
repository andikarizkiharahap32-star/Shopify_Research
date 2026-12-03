import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './lib/api';
import { AdminShell, type AdminTab, type WorkspaceMode } from './layout/AdminShell';
import { AdminAnalyticsTab } from './features/admin/analytics/AnalyticsView';
import { AdminFiltersTab } from './features/admin/filters/FiltersView';
import { AdminMerchandisingTab } from './features/admin/merchandising/MerchandisingView';
import { AdminRecommendationsTab } from './features/admin/recommendations/RecommendationsView';
import { AdminSyncWebhooksTab } from './features/admin/sync/SyncWebhooksView';
import { StorefrontView } from './features/storefront/StorefrontView';
import type {
  AnalyticsOverview,
  CatalogProduct,
  CollectionInfo,
  FilterDefinition,
  FilterValueGroup,
  MerchandisingRule,
  RecommendationRule,
  StoreSettings,
  SyncStatusResponse,
  SynonymGroup,
} from '../shared/types';

export const App: React.FC = () => {
  const [mode, setMode] = useState<WorkspaceMode>('admin');
  const [adminTab, setAdminTab] = useState<AdminTab>('analytics');

  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [collections, setCollections] = useState<CollectionInfo[]>([]);
  const [filters, setFilters] = useState<FilterDefinition[]>([]);
  const [valueGroups, setValueGroups] = useState<FilterValueGroup[]>([]);
  const [merchRules, setMerchRules] = useState<MerchandisingRule[]>([]);
  const [synonyms, setSynonyms] = useState<SynonymGroup[]>([]);
  const [recRules, setRecRules] = useState<RecommendationRule[]>([]);
  const [settings, setSettings] = useState<StoreSettings>({
    variantLevelStockAccuracy: true,
    hideOutOfStockProducts: false,
    demoteOutOfStockInSearch: true,
    exactSkuPriority: true,
    semanticHybridSearch: true,
    emptyFilterBehavior: 'hide',
  });
  const [syncStatus, setSyncStatus] = useState<SyncStatusResponse | null>(null);

  const [prefillSynonymTerm, setPrefillSynonymTerm] = useState<string | null>(null);
  const [selectedRecProductId, setSelectedRecProductId] = useState<string | null>(null);
  const [storefrontQuery, setStorefrontQuery] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 3200);
  }, []);

  const loadAllState = useCallback(async () => {
    const [
      anRes,
      prodRes,
      colRes,
      fltRes,
      grpRes,
      merchRes,
      synRes,
      recRes,
      setRes,
      syncRes,
    ] = await Promise.all([
      api.getAnalytics(),
      api.getAdminProducts(),
      api.getCollections(),
      api.getFilters(),
      api.getFilterGroups(),
      api.getMerchandisingRules(),
      api.getSynonyms(),
      api.getRecommendationRules(),
      api.getSettings(),
      api.getSyncStatus(),
    ]);

    setAnalytics(anRes);
    setProducts(prodRes);
    setCollections(colRes);
    setFilters(fltRes);
    setValueGroups(grpRes);
    setMerchRules(merchRes);
    setSynonyms(synRes);
    setRecRules(recRes);
    setSettings(setRes);
    setSyncStatus(syncRes);
  }, []);

  useEffect(() => {
    loadAllState();
  }, [loadAllState]);

  const refreshAnalyticsOnly = useCallback(async () => {
    setAnalytics(await api.getAnalytics());
  }, []);

  const handleGlobalSync = useCallback(async () => {
    await api.runFullSync();
    await loadAllState();
    showToast('Full catalog re-index completed');
  }, [loadAllState, showToast]);

  return (
    <AdminShell
      mode={mode}
      adminTab={adminTab}
      shopDomain={syncStatus?.shopifyShopDomain ?? 'atelier-meridian.myshopify.com'}
      orderCount={analytics?.attributedOrders ?? 10}
      syncStatus={syncStatus}
      toastMessage={toastMessage}
      onModeChange={setMode}
      onAdminTabChange={setAdminTab}
      onTriggerSync={handleGlobalSync}
      onRefreshTelemetry={refreshAnalyticsOnly}
      onNotify={showToast}
    >
      {mode === 'storefront' ? (
        <StorefrontView
          collections={collections}
          initialQuery={storefrontQuery}
          onClearInitialQuery={() => setStorefrontQuery(null)}
          onTelemetryRecorded={refreshAnalyticsOnly}
        />
      ) : (
        <>
          {adminTab === 'analytics' && (
            <AdminAnalyticsTab
              analytics={analytics}
              products={products}
              onRefresh={async () => {
                await refreshAnalyticsOnly();
                showToast('Performance metrics refreshed');
              }}
              onQuickCreateSynonym={(term) => {
                setPrefillSynonymTerm(term);
                setAdminTab('merchandising');
                showToast(`Prefilled synonym editor with "${term}"`);
              }}
              onInspectProductRecommendations={(productId) => {
                setSelectedRecProductId(productId);
                setAdminTab('recommendations');
              }}
              onPreviewSearchQuery={(q) => {
                setStorefrontQuery(q);
                setMode('storefront');
                showToast(`Previewing storefront results for "${q}"`);
              }}
            />
          )}

          {adminTab === 'filters' && (
            <AdminFiltersTab
              filters={filters}
              valueGroups={valueGroups}
              collections={collections}
              settings={settings}
              onSaveFilters={async (defs) => {
                setFilters(await api.saveFilters(defs));
                showToast('Filter configuration saved');
              }}
              onSaveGroup={async (grp) => {
                setValueGroups(await api.saveFilterGroup(grp));
                showToast(`Saved swatch group "${grp.groupLabel}"`);
              }}
              onDeleteGroup={async (id) => {
                setValueGroups(await api.deleteFilterGroup(id));
                showToast('Swatch group removed');
              }}
              onUpdateSettings={async (patch) => {
                setSettings(await api.updateSettings(patch));
                showToast('Filter engine settings updated');
              }}
            />
          )}

          {adminTab === 'merchandising' && (
            <AdminMerchandisingTab
              products={products}
              rules={merchRules}
              synonyms={synonyms}
              prefillSynonymTerm={prefillSynonymTerm}
              onClearPrefills={() => setPrefillSynonymTerm(null)}
              onPreviewSearchQuery={(q) => {
                setStorefrontQuery(q);
                setMode('storefront');
                showToast(`Testing "${q}" in Live Storefront`);
              }}
              onSaveRule={async (rule) => {
                setMerchRules(await api.saveMerchandisingRule(rule));
                showToast(`Saved product boost "${rule.name}"`);
              }}
              onDeleteRule={async (id) => {
                setMerchRules(await api.deleteMerchandisingRule(id));
                showToast('Product boost deleted');
              }}
              onSaveSynonym={async (syn) => {
                setSynonyms(await api.saveSynonym(syn));
                showToast(`Saved synonym group "${syn.sourceTerm || syn.terms[0]}"`);
              }}
              onDeleteSynonym={async (id) => {
                setSynonyms(await api.deleteSynonym(id));
                showToast('Synonym group deleted');
              }}
            />
          )}

          {adminTab === 'recommendations' && (
            <AdminRecommendationsTab
              products={products}
              rules={recRules}
              initialProductId={selectedRecProductId}
              onBackToOverview={() => setAdminTab('analytics')}
              onSaveRule={async (rule) => {
                await api.saveRecommendationRule(rule);
                setRecRules(await api.getRecommendationRules());
                showToast('Urutan posisi produk berhasil disimpan');
              }}
              onUpdateProductImage={async (productId, imageUrl) => {
                await api.updateProductImage(productId, imageUrl);
                setProducts(await api.getAdminProducts());
                showToast('Shopify image endpoint berhasil disimpan');
              }}
            />
          )}

          {adminTab === 'sync' && <AdminSyncWebhooksTab />}
        </>
      )}
    </AdminShell>
  );
};
