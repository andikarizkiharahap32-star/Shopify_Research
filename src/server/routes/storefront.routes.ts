import { Router } from 'express';
import { catalogRepo } from '../database/repository.js';
import { getSearchEngine } from '../engines/index.js';
import { recommendationService } from '../services/recommendation.service.js';
import { analyticsService } from '../services/analytics.service.js';
import { queryCache } from '../services/cache.service.js';
import type {
  PredictiveSearchResponse,
  ProductRecommendationsResponse,
  SearchRequest,
  SearchResponse,
} from '../../shared/types/index.js';

export const storefrontRouter = Router();

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
}

storefrontRouter.get('/collections', (_req, res) => {
  res.json(catalogRepo.getAllCollections());
});

storefrontRouter.post('/search', async (req, res, next) => {
  try {
    const body = (req.body ?? {}) as SearchRequest & { recordAnalytics?: boolean };
    const { recordAnalytics, ...searchParams } = body;
    const cacheKey = `search:${stableStringify(searchParams)}`;

    let response = queryCache.get<SearchResponse>(cacheKey);
    if (response) {
      res.setHeader('X-Cache', 'HIT');
    } else {
      res.setHeader('X-Cache', 'MISS');
      const engine = getSearchEngine();
      response = await engine.search(searchParams);
      queryCache.set(cacheKey, response);
    }

    if (recordAnalytics && searchParams.query && searchParams.query.trim().length >= 2) {
      analyticsService.recordSearchQuery(searchParams.query, response.totalHits);
    }
    res.json(response);
  } catch (err) {
    next(err);
  }
});

storefrontRouter.get('/predictive-search', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '');
    const cacheKey = `predictive:${q.trim().toLowerCase()}`;

    let response = queryCache.get<PredictiveSearchResponse>(cacheKey);
    if (response) {
      res.setHeader('X-Cache', 'HIT');
    } else {
      res.setHeader('X-Cache', 'MISS');
      const engine = getSearchEngine();
      response = await engine.predictiveSearch(q);
      queryCache.set(cacheKey, response);
    }

    res.json(response);
  } catch (err) {
    next(err);
  }
});

storefrontRouter.get('/products/:idOrHandle', (req, res) => {
  const product = catalogRepo.getProductByIdOrHandle(req.params.idOrHandle);
  if (!product) {
    res.status(404).json({ code: 'NOT_FOUND', error: 'Product not found' });
    return;
  }
  res.json(product);
});

storefrontRouter.get('/recommendations/:idOrHandle', (req, res) => {
  const cacheKey = `recs:${req.params.idOrHandle}`;
  const cached = queryCache.get<ProductRecommendationsResponse>(cacheKey);
  if (cached) {
    res.setHeader('X-Cache', 'HIT');
    res.json(cached);
    return;
  }

  const recs = recommendationService.getRecommendations(req.params.idOrHandle);
  if (!recs) {
    res.status(404).json({ code: 'NOT_FOUND', error: 'Product not found' });
    return;
  }

  res.setHeader('X-Cache', 'MISS');
  queryCache.set(cacheKey, recs);
  res.json(recs);
});

storefrontRouter.post('/telemetry', (req, res) => {
  const { type, query, resultCount, productId, filterKey, filterValue, productIds, orderTotal } =
    req.body ?? {};

  if (type === 'search_query' && typeof query === 'string') {
    const count = Number(resultCount ?? 0);
    if (!Number.isFinite(count) || count < 0) {
      res.status(400).json({ code: 'VALIDATION_ERROR', error: 'resultCount must be a non-negative number' });
      return;
    }
    analyticsService.recordSearchQuery(query, count);
  } else if (type === 'search_click' && typeof productId === 'string' && productId.trim()) {
    analyticsService.recordSearchClick(String(query ?? ''), productId.trim());
  } else if (type === 'filter_applied' && typeof filterKey === 'string' && filterKey.trim()) {
    analyticsService.recordFilterApplied(filterKey.trim(), String(filterValue ?? ''));
  } else if (type === 'recommendation_click' && typeof productId === 'string' && productId.trim()) {
    analyticsService.recordRecommendationClick(productId.trim());
  } else if (
    type === 'order_completed' &&
    Array.isArray(productIds) &&
    productIds.every((id) => typeof id === 'string' && id.trim().length > 0)
  ) {
    const total = Number(orderTotal ?? 0);
    if (!Number.isFinite(total) || total < 0) {
      res.status(400).json({ code: 'VALIDATION_ERROR', error: 'orderTotal must be a non-negative number' });
      return;
    }
    analyticsService.recordAttributedOrder(productIds, total);
    queryCache.invalidatePrefix('recs:');
  } else {
    res.status(400).json({ code: 'VALIDATION_ERROR', error: 'Invalid or incomplete telemetry event payload' });
    return;
  }

  res.json({ recorded: true });
});
