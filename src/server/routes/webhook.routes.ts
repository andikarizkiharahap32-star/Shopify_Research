import express, { Router } from 'express';
import { shopifySyncService } from '../services/shopifySync.service.js';
import { indexingQueue } from '../services/jobQueue.service.js';
import { queryCache } from '../services/cache.service.js';

export const webhookRouter = Router();

webhookRouter.post(
  '/shopify',
  express.raw({ type: 'application/json' }),
  async (req, res, next) => {
    try {
      const rawBuffer = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(JSON.stringify(req.body ?? {}), 'utf8');
      const hmac = req.header('X-Shopify-Hmac-Sha256');
      const topic = req.header('X-Shopify-Topic') || 'products/update';
      const webhookId = req.header('X-Shopify-Webhook-Id');

      const verified = shopifySyncService.verifyShopifyHmac(rawBuffer, hmac);
      if (!verified) {
        shopifySyncService.logWebhookEvent(
          topic,
          'Rejected webhook: Invalid HMAC-SHA256 signature',
          false
        );
        res.status(401).json({
          code: 'INVALID_HMAC',
          error: 'Invalid X-Shopify-Hmac-Sha256 signature',
        });
        return;
      }

      let payload: Record<string, unknown>;
      try {
        payload = JSON.parse(rawBuffer.toString('utf8')) as Record<string, unknown>;
      } catch {
        res.status(400).json({
          code: 'INVALID_JSON',
          error: 'Invalid JSON webhook payload',
        });
        return;
      }
      const job = await indexingQueue.enqueue({
        jobName: `webhook:${topic}`,
        idempotencyKey: webhookId ? `shopify:${webhookId}` : undefined,
        handler: () => shopifySyncService.processWebhook(topic, payload, true),
      });

      if (job.deduplicated) {
        res.status(200).json({ ok: true, deduplicated: true, summary: 'Duplicate webhook skipped' });
        return;
      }

      queryCache.invalidateAll();
      res.status(200).json(job.result);
    } catch (err) {
      next(err);
    }
  }
);
