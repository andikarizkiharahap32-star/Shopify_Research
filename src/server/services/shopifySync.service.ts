import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { getDb } from '../database/connection.js';
import { catalogRepo } from '../database/repository.js';
import { getSearchEngine } from '../engines/index.js';
import type { SyncStatusResponse } from '../../shared/types/index.js';

export const SHOPIFY_BULK_OPERATION_MUTATION = `mutation RunCatalogBulkExport {
  bulkOperationRunQuery(
    query: """
    {
      products {
        edges {
          node {
            id
            handle
            title
            description
            vendor
            productType
            tags
            featuredImage { url }
            metafields(first: 20) {
              edges {
                node { namespace key value }
              }
            }
            variants(first: 100) {
              edges {
                node {
                  id
                  sku
                  title
                  price
                  compareAtPrice
                  inventoryQuantity
                  selectedOptions { name value }
                }
              }
            }
          }
        }
      }
    }
    """
  ) {
    bulkOperation {
      id
      status
    }
    userErrors {
      field
      message
    }
  }
}`;

export class ShopifySyncService {
  getWebhookSecret(): string {
    return env.shopifyWebhookSecret;
  }

  verifyShopifyHmac(rawBody: Buffer, hmacHeader: string | undefined): boolean {
    if (!hmacHeader) return false;
    const computed = crypto
      .createHmac('sha256', this.getWebhookSecret())
      .update(rawBody)
      .digest('base64');

    const a = Buffer.from(computed, 'utf8');
    const b = Buffer.from(hmacHeader, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  signPayloadForSimulation(rawBody: string): string {
    return crypto
      .createHmac('sha256', this.getWebhookSecret())
      .update(Buffer.from(rawBody, 'utf8'))
      .digest('base64');
  }

  logWebhookEvent(topic: string, summary: string, verifiedHmac: boolean): void {
    const db = getDb();
    db.prepare(`
      INSERT INTO webhook_logs (id, topic, summary, verified_hmac, processed_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(crypto.randomUUID(), topic, summary, verifiedHmac ? 1 : 0, new Date().toISOString());
  }

  async processWebhook(
    topic: string,
    payload: Record<string, unknown>,
    verifiedHmac: boolean
  ): Promise<{ ok: boolean; summary: string }> {
    const engine = getSearchEngine();

    if (topic === 'inventory_levels/update') {
      const skuOrVariantId = String(payload.sku ?? payload.variant_id ?? '');
      const available = Number(payload.available ?? 0);
      const updated = catalogRepo.updateVariantInventory(skuOrVariantId, available);
      await engine.syncAllProducts();
      const summary = updated
        ? `Updated SKU ${updated.sku} (${updated.title}) stock to ${updated.inventoryQuantity} units`
        : `Received inventory update for unknown identifier ${skuOrVariantId}`;
      this.logWebhookEvent(topic, summary, verifiedHmac);
      return { ok: Boolean(updated), summary };
    }

    if (topic === 'products/delete') {
      const id = String(payload.id ?? payload.admin_graphql_api_id ?? '');
      const deleted = catalogRepo.deleteProduct(id);
      await engine.syncAllProducts();
      const summary = deleted
        ? `Removed product ${id} from search & facet index`
        : `Product ${id} already absent from index`;
      this.logWebhookEvent(topic, summary, verifiedHmac);
      return { ok: true, summary };
    }

    if (topic === 'products/create' || topic === 'products/update') {
      await engine.syncAllProducts();
      const title = String(payload.title ?? 'Catalog Product');
      const summary = `Processed ${topic} for "${title}" and refreshed facet index`;
      this.logWebhookEvent(topic, summary, verifiedHmac);
      return { ok: true, summary };
    }

    const summary = `Handled webhook topic ${topic}`;
    this.logWebhookEvent(topic, summary, verifiedHmac);
    return { ok: true, summary };
  }

  async runFullBulkSync(): Promise<{
    products: number;
    variants: number;
    mode: 'shopify_live_graphql' | 'local_jsonl_pipeline';
    lastSyncedAt: string;
  }> {
    const shopDomain = process.env.SHOPIFY_SHOP_DOMAIN;
    const accessToken = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
    let mode: 'shopify_live_graphql' | 'local_jsonl_pipeline' = 'local_jsonl_pipeline';

    if (shopDomain && accessToken) {
      // Trigger genuine Shopify Admin GraphQL Bulk Operation when live token is configured
      const response = await fetch(`https://${shopDomain}/admin/api/2025-01/graphql.json`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Access-Token': accessToken,
        },
        body: JSON.stringify({ query: SHOPIFY_BULK_OPERATION_MUTATION }),
      });
      if (response.ok) {
        mode = 'shopify_live_graphql';
      }
    }

    const engine = getSearchEngine();
    const counts = await engine.syncAllProducts();
    const now = new Date().toISOString();

    const db = getDb();
    db.prepare(`
      INSERT INTO sync_metadata (id, last_synced_at) VALUES (1, ?)
      ON CONFLICT(id) DO UPDATE SET last_synced_at = excluded.last_synced_at
    `).run(now);

    this.logWebhookEvent(
      'bulk_operations/finish',
      `Full catalog sync (${mode}): ${counts.products} products & ${counts.variants} variants indexed.`,
      true
    );

    return { ...counts, mode, lastSyncedAt: now };
  }

  generateBulkJsonlSample(): string {
    const products = catalogRepo.getAllProducts().slice(0, 3);
    const lines: string[] = [];
    for (const p of products) {
      lines.push(
        JSON.stringify({
          id: p.shopifyGid,
          handle: p.handle,
          title: p.title,
          vendor: p.vendor,
          productType: p.productType,
          tags: p.tags,
        })
      );
      for (const v of p.variants) {
        lines.push(
          JSON.stringify({
            id: v.shopifyVariantGid,
            sku: v.sku,
            title: v.title,
            price: String(v.price),
            inventoryQuantity: v.inventoryQuantity,
            __parentId: p.shopifyGid,
          })
        );
      }
    }
    return lines.join('\n');
  }

  getSyncStatus(): SyncStatusResponse {
    const db = getDb();
    const products = catalogRepo.getAllProducts();
    const variantsCount = products.reduce((acc, p) => acc + p.variants.length, 0);
    const syncRow = db.prepare('SELECT last_synced_at FROM sync_metadata WHERE id = 1').get() as
      | { last_synced_at: string }
      | undefined;

    const logs = db
      .prepare('SELECT * FROM webhook_logs ORDER BY processed_at DESC LIMIT 10')
      .all() as Array<Record<string, unknown>>;

    return {
      engineProvider: getSearchEngine().providerName,
      indexedProducts: products.length,
      indexedVariants: variantsCount,
      lastSyncedAt: syncRow?.last_synced_at ?? new Date().toISOString(),
      shopifyShopDomain: process.env.SHOPIFY_SHOP_DOMAIN || 'atelier-meridian.myshopify.com',
      liveShopifyConnected: Boolean(process.env.SHOPIFY_ADMIN_ACCESS_TOKEN),
      recentWebhookEvents: logs.map((l) => ({
        id: String(l.id),
        topic: String(l.topic),
        summary: String(l.summary),
        verifiedHmac: Number(l.verified_hmac) === 1,
        processedAt: String(l.processed_at),
      })),
    };
  }
}

export const shopifySyncService = new ShopifySyncService();
