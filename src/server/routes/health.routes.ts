import { Router } from 'express';
import { getDb } from '../database/connection.js';
import { getSearchEngine } from '../engines/index.js';
import { queryCache } from '../services/cache.service.js';
import { indexingQueue } from '../services/jobQueue.service.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const db = getDb();
  const productCountRow = db.prepare('SELECT COUNT(*) as cnt FROM products').get() as {
    cnt: number;
  };
  const variantCountRow = db.prepare('SELECT COUNT(*) as cnt FROM product_variants').get() as {
    cnt: number;
  };

  res.json({
    status: 'ok',
    uptimeSeconds: Math.floor(process.uptime()),
    engineProvider: getSearchEngine().providerName,
    database: {
      connected: true,
      products: Number(productCountRow.cnt),
      variants: Number(variantCountRow.cnt),
    },
    cache: queryCache.getStats(),
    jobQueue: indexingQueue.getStats(),
    memoryMb: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1)),
    timestamp: new Date().toISOString(),
  });
});
