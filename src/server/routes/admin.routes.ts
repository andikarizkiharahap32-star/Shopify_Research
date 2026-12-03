import { Router } from 'express';
import { catalogRepo } from '../database/repository.js';
import { getSearchEngine } from '../engines/index.js';
import { analyticsService } from '../services/analytics.service.js';
import { queryCache } from '../services/cache.service.js';
import { indexingQueue } from '../services/jobQueue.service.js';
import {
  SHOPIFY_BULK_OPERATION_MUTATION,
  shopifySyncService,
} from '../services/shopifySync.service.js';
import { emisellClient } from '../services/emisellClient.service.js';
import {
  ImageValidationError,
  resolveAndVerifyImageEndpoint,
} from '../services/imageResolver.service.js';
import { clearErrorLogs, getErrorLogs } from '../middleware/errorHandler.js';
import { requireEmisellScopes } from '../middleware/scopeGuard.js';
import {
  validateBoostPayload,
  validateFilterGroupPayload,
  validateInventoryPayload,
  validateProductImagePayload,
  validateRecommendationPayload,
  validateRedirectPayload,
  validateSynonymPayload,
} from '../middleware/validation.js';

export const adminRouter = Router();

adminRouter.get('/analytics', (_req, res) => {
  res.json(analyticsService.getOverview());
});

adminRouter.get('/products', (_req, res) => {
  res.json(catalogRepo.getAllProducts());
});

adminRouter.patch('/products/:id/image', validateProductImagePayload, async (req, res, next) => {
  try {
    const resolved = await resolveAndVerifyImageEndpoint(String(req.body.imageUrl));
    const updated = catalogRepo.updateProductImage(
      String(req.params.id),
      resolved.resolvedImageUrl
    );
    if (!updated) {
      res.status(404).json({ code: 'NOT_FOUND', error: 'Product not found' });
      return;
    }
    await getSearchEngine().syncAllProducts();
    queryCache.invalidateAll();
    res.json({
      ...updated,
      imageVerification: {
        resolvedImageUrl: resolved.resolvedImageUrl,
        contentType: resolved.contentType,
        sourceType: resolved.sourceType,
      },
    });
  } catch (err) {
    if (err instanceof ImageValidationError) {
      res.status(err.statusCode).json({ code: err.code, error: err.message });
      return;
    }
    next(err);
  }
});

adminRouter.patch('/variants/:sku/inventory', validateInventoryPayload, async (req, res, next) => {
  try {
    const quantity = Number(req.body.inventoryQuantity);
    const updated = catalogRepo.updateVariantInventory(String(req.params.sku), quantity);
    if (!updated) {
      res.status(404).json({ code: 'NOT_FOUND', error: 'Variant not found' });
      return;
    }
    await getSearchEngine().syncAllProducts();
    queryCache.invalidateAll();
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/filters', (_req, res) => {
  res.json(catalogRepo.getFilterDefinitions());
});

adminRouter.put('/filters', (req, res) => {
  if (!Array.isArray(req.body)) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: 'Filter definitions payload must be an array',
    });
    return;
  }
  const saved = catalogRepo.saveFilterDefinitions(req.body);
  queryCache.invalidateAll();
  res.json(saved);
});

adminRouter.get('/filter-groups', (_req, res) => {
  res.json(catalogRepo.getFilterValueGroups());
});

adminRouter.post('/filter-groups', validateFilterGroupPayload, (req, res) => {
  const saved = catalogRepo.upsertFilterValueGroup(req.body);
  queryCache.invalidateAll();
  res.json(saved);
});

adminRouter.delete('/filter-groups/:id', (req, res) => {
  const saved = catalogRepo.deleteFilterValueGroup(req.params.id);
  queryCache.invalidateAll();
  res.json(saved);
});

adminRouter.get('/merchandising', (_req, res) => {
  res.json(catalogRepo.getMerchandisingRules());
});

adminRouter.post('/merchandising', validateBoostPayload, (req, res) => {
  const saved = catalogRepo.upsertMerchandisingRule(req.body);
  queryCache.invalidateAll();
  res.json(saved);
});

adminRouter.delete('/merchandising/:id', (req, res) => {
  const saved = catalogRepo.deleteMerchandisingRule(req.params.id);
  queryCache.invalidateAll();
  res.json(saved);
});

adminRouter.get('/synonyms', (_req, res) => {
  res.json(catalogRepo.getSynonymGroups());
});

adminRouter.post('/synonyms', validateSynonymPayload, (req, res) => {
  const saved = catalogRepo.upsertSynonymGroup(req.body);
  queryCache.invalidateAll();
  res.json(saved);
});

adminRouter.delete('/synonyms/:id', (req, res) => {
  const saved = catalogRepo.deleteSynonymGroup(req.params.id);
  queryCache.invalidateAll();
  res.json(saved);
});

adminRouter.get('/redirects', (_req, res) => {
  res.json(catalogRepo.getRedirects());
});

adminRouter.post('/redirects', validateRedirectPayload, (req, res) => {
  const saved = catalogRepo.upsertRedirect({
    ...req.body,
    description: typeof req.body.description === 'string' ? req.body.description : '',
    active: req.body.active ?? true,
  });
  queryCache.invalidateAll();
  res.json(saved);
});

adminRouter.delete('/redirects/:id', (req, res) => {
  const saved = catalogRepo.deleteRedirect(req.params.id);
  queryCache.invalidateAll();
  res.json(saved);
});

adminRouter.get('/recommendations', (_req, res) => {
  res.json(catalogRepo.getRecommendationRules());
});

adminRouter.put('/recommendations/:productId', validateRecommendationPayload, (req, res) => {
  const product = catalogRepo.getProductByIdOrHandle(String(req.params.productId));
  if (!product) {
    res.status(404).json({ code: 'NOT_FOUND', error: 'Product not found' });
    return;
  }
  const rule = catalogRepo.upsertRecommendationRule({
    productId: product.id,
    relatedMode: req.body.relatedMode ?? 'auto_and_manual',
    relatedProductIds: Array.isArray(req.body.relatedProductIds) ? req.body.relatedProductIds : [],
    complementaryProductIds: Array.isArray(req.body.complementaryProductIds)
      ? req.body.complementaryProductIds
      : [],
  });
  queryCache.invalidatePrefix('recs:');
  res.json(rule);
});

adminRouter.get('/metafields/:productId', (req, res) => {
  const metafields = catalogRepo.exportShopifyDiscoveryMetafields(req.params.productId);
  if (!metafields || Object.keys(metafields).length === 0) {
    res.status(404).json({ code: 'NOT_FOUND', error: 'Product not found' });
    return;
  }
  res.json(metafields);
});

adminRouter.get('/settings', (_req, res) => {
  res.json(catalogRepo.getStoreSettings());
});

adminRouter.patch('/settings', (req, res) => {
  const saved = catalogRepo.saveStoreSettings(req.body ?? {});
  queryCache.invalidateAll();
  res.json(saved);
});

adminRouter.get('/sync/status', (_req, res) => {
  res.json(shopifySyncService.getSyncStatus());
});

adminRouter.get('/sync/emisell-manifest', (_req, res) => {
  res.json(emisellClient.getManifest());
});

adminRouter.post(
  '/sync/emisell',
  requireEmisellScopes('read_products'),
  async (req, res, next) => {
    try {
      const { baseUrl, accessToken } = (req.body ?? {}) as {
        baseUrl?: string;
        accessToken?: string;
      };
      const job = await indexingQueue.enqueue({
        jobName: 'emisell_products_pull',
        handler: () => emisellClient.pullProductsAndImages({ baseUrl, accessToken }),
      });
      res.json({ result: job.result, status: shopifySyncService.getSyncStatus() });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.post('/sync/run', async (_req, res, next) => {
  try {
    const job = await indexingQueue.enqueue({
      jobName: 'bulk_catalog_sync',
      handler: () => shopifySyncService.runFullBulkSync(),
    });
    queryCache.invalidateAll();
    res.json({ result: job.result, status: shopifySyncService.getSyncStatus() });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/sync/jsonl-preview', (_req, res) => {
  res.json({
    graphqlMutation: SHOPIFY_BULK_OPERATION_MUTATION,
    jsonlPreview: shopifySyncService.generateBulkJsonlSample(),
  });
});

adminRouter.post('/sync/simulate-webhook', async (req, res, next) => {
  try {
    const topic = String(req.body?.topic ?? 'inventory_levels/update');
    const payloadObj = (req.body?.payload ?? {}) as Record<string, unknown>;
    const rawStr = JSON.stringify(payloadObj);
    const hmac = shopifySyncService.signPayloadForSimulation(rawStr);
    const verified = shopifySyncService.verifyShopifyHmac(Buffer.from(rawStr, 'utf8'), hmac);

    const job = await indexingQueue.enqueue({
      jobName: `webhook:${topic}`,
      handler: () => shopifySyncService.processWebhook(topic, payloadObj, verified),
    });

    queryCache.invalidateAll();
    res.json({
      ...(job.result ?? { ok: true, summary: 'Processed via queue' }),
      generatedHmac: hmac,
      status: shopifySyncService.getSyncStatus(),
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/monitor/logs', async (_req, res) => {
  let ngrokOnline = false;
  let tunnels: Array<{ name: string; publicUrl: string; addr: string; proto: string }> = [];
  let requests: Array<{
    id: string;
    method: string;
    uri: string;
    status: number;
    durationMs: number;
    startedAt: string;
  }> = [];
  let ngrokError: string | undefined;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const [tunnelsRes, requestsRes] = await Promise.all([
      fetch('http://127.0.0.1:4040/api/tunnels', { signal: controller.signal }),
      fetch('http://127.0.0.1:4040/api/requests/http?limit=25', { signal: controller.signal }),
    ]);
    clearTimeout(timer);

    if (tunnelsRes.ok) {
      const tJson = (await tunnelsRes.json()) as {
        tunnels?: Array<{
          name?: string;
          public_url?: string;
          proto?: string;
          config?: { addr?: string };
        }>;
      };
      ngrokOnline = true;
      tunnels = (tJson.tunnels ?? []).map((t) => ({
        name: String(t.name ?? 'tunnel'),
        publicUrl: String(t.public_url ?? ''),
        addr: String(t.config?.addr ?? ''),
        proto: String(t.proto ?? 'https'),
      }));
    }

    if (requestsRes.ok) {
      const rJson = (await requestsRes.json()) as {
        requests?: Array<{
          id?: string;
          started_at?: string;
          duration?: number;
          request?: { method?: string; uri?: string };
          response?: { status_code?: number };
        }>;
      };
      requests = (rJson.requests ?? []).map((r) => ({
        id: String(r.id ?? ''),
        method: String(r.request?.method ?? 'GET'),
        uri: String(r.request?.uri ?? '/'),
        status: Number(r.response?.status_code ?? 0),
        durationMs: Number(((r.duration ?? 0) / 1_000_000).toFixed(1)),
        startedAt: String(r.started_at ?? ''),
      }));
    }
  } catch {
    ngrokError = 'ngrok agent is not running on 127.0.0.1:4040';
  }

  res.json({
    ngrok: {
      online: ngrokOnline,
      tunnels,
      requests,
      ...(ngrokError ? { error: ngrokError } : {}),
    },
    errors: {
      runtimeErrors: getErrorLogs(),
      deadLetters: indexingQueue.getStats().deadLetters,
    },
  });
});

adminRouter.delete('/monitor/logs', (_req, res) => {
  clearErrorLogs();
  res.json({ cleared: true });
});
