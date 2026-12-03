import { env } from '../config/env.js';
import { catalogRepo } from '../database/repository.js';
import { getSearchEngine } from '../engines/index.js';
import { queryCache } from './cache.service.js';
import { shopifySyncService } from './shopifySync.service.js';
import { EMISELL_REQUIRED_SCOPES, hasGrantedScopes } from '../middleware/scopeGuard.js';
import type { CatalogProduct, ProductVariant } from '../../shared/types/index.js';

export interface EmisellSyncOptions {
  baseUrl?: string;
  accessToken?: string;
}

export interface EmisellSyncResult {
  syncedProducts: number;
  syncedVariants: number;
  imagesUpdated: number;
  sourceUrl: string;
  syncedAt: string;
}

const FALLBACK_PLACEHOLDER_IMAGE =
  'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=900&q=80';

function extractImageUrl(raw: Record<string, unknown>): string {
  if (typeof raw.imageUrl === 'string' && raw.imageUrl.trim()) return raw.imageUrl.trim();
  if (typeof raw.image_url === 'string' && raw.image_url.trim()) return raw.image_url.trim();
  if (typeof raw.featured_image === 'string' && raw.featured_image.trim()) {
    return raw.featured_image.trim();
  }

  const featuredObj = raw.featuredImage as { url?: unknown } | undefined;
  if (featuredObj && typeof featuredObj.url === 'string' && featuredObj.url.trim()) {
    return featuredObj.url.trim();
  }

  const imageObj = raw.image as { src?: unknown; url?: unknown } | string | undefined;
  if (typeof imageObj === 'string' && imageObj.trim()) return imageObj.trim();
  if (imageObj && typeof imageObj === 'object') {
    if (typeof imageObj.src === 'string' && imageObj.src.trim()) return imageObj.src.trim();
    if (typeof imageObj.url === 'string' && imageObj.url.trim()) return imageObj.url.trim();
  }

  const imagesArr = raw.images as Array<{ src?: unknown; url?: unknown } | string> | undefined;
  if (Array.isArray(imagesArr) && imagesArr.length > 0) {
    const first = imagesArr[0];
    if (typeof first === 'string' && first.trim()) return first.trim();
    if (first && typeof first === 'object') {
      if (typeof first.src === 'string' && first.src.trim()) return first.src.trim();
      if (typeof first.url === 'string' && first.url.trim()) return first.url.trim();
    }
  }

  return FALLBACK_PLACEHOLDER_IMAGE;
}

export function mapEmisellProductToCatalog(raw: Record<string, unknown>): CatalogProduct {
  const id = String(raw.id ?? raw.product_id ?? `prod_${Date.now()}`);
  const handle = String(
    raw.handle ??
      String(raw.title ?? id)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
  );
  const now = new Date().toISOString();

  const rawVariants = Array.isArray(raw.variants)
    ? (raw.variants as Array<Record<string, unknown>>)
    : [];

  const variants: ProductVariant[] =
    rawVariants.length > 0
      ? rawVariants.map((v, idx) => ({
          id: String(v.id ?? `${id}_var_${idx}`),
          productId: id,
          shopifyVariantGid: String(
            v.admin_graphql_api_id ?? v.shopifyVariantGid ?? `gid://emisell/ProductVariant/${v.id ?? idx}`
          ),
          sku: String(v.sku || `${handle.toUpperCase().slice(0, 8)}-${idx + 1}`),
          title: String(v.title ?? `${v.option1 ?? 'Default'}`),
          color: String(v.color ?? v.option1 ?? 'Default'),
          size: String(v.size ?? v.option2 ?? 'One Size'),
          material: String(v.material ?? v.option3 ?? 'Standard'),
          price: Number(v.price ?? 0),
          compareAtPrice: v.compare_at_price != null ? Number(v.compare_at_price) : null,
          inventoryQuantity: Number(v.inventory_quantity ?? v.inventoryQuantity ?? v.stock ?? 10),
        }))
      : [
          {
            id: `${id}_var_default`,
            productId: id,
            shopifyVariantGid: `gid://emisell/ProductVariant/${id}`,
            sku: String(raw.sku ?? `${handle.toUpperCase().slice(0, 10)}-01`),
            title: 'Default',
            color: 'Default',
            size: 'One Size',
            material: 'Standard',
            price: Number(raw.price ?? 0),
            compareAtPrice: null,
            inventoryQuantity: Number(raw.inventory_quantity ?? raw.stock ?? 10),
          },
        ];

  const tags = Array.isArray(raw.tags)
    ? raw.tags.map(String)
    : typeof raw.tags === 'string'
    ? raw.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    : [];

  const collections = Array.isArray(raw.collections)
    ? raw.collections.map((c) =>
        typeof c === 'string' ? c : String((c as Record<string, unknown>).handle ?? 'all')
      )
    : ['outerwear-apparel'];

  return {
    id,
    shopifyGid: String(raw.admin_graphql_api_id ?? raw.shopifyGid ?? `gid://emisell/Product/${id}`),
    handle,
    title: String(raw.title ?? 'Untitled Product'),
    description: String(raw.body_html ?? raw.description ?? '').replace(/<[^>]+>/g, ''),
    vendor: String(raw.vendor ?? 'Emisell Store'),
    productType: String(raw.product_type ?? raw.productType ?? 'General'),
    collections,
    tags,
    metafields: (raw.metafields as Record<string, string | undefined>) ?? {},
    imageUrl: extractImageUrl(raw),
    rating: Number(raw.rating ?? 4.8),
    reviewCount: Number(raw.review_count ?? raw.reviewCount ?? 12),
    salesCount: Number(raw.sales_count ?? raw.salesCount ?? 50),
    variants,
    updatedAt: String(raw.updated_at ?? raw.updatedAt ?? now),
  };
}

export class EmisellClientService {
  getManifest() {
    const scopeCheck = hasGrantedScopes([...EMISELL_REQUIRED_SCOPES]);
    return {
      apiBaseUrl: env.emisellApiBaseUrl,
      hasAccessToken: Boolean(env.emisellAccessToken),
      tunnelPublicUrl: env.tunnelPublicUrl ?? null,
      requiredScopes: [...EMISELL_REQUIRED_SCOPES],
      grantedScopes: scopeCheck.granted,
      missingScopes: scopeCheck.missing,
      endpoints: {
        products: `${env.emisellApiBaseUrl}/v1/products`,
        productDetail: `${env.emisellApiBaseUrl}/v1/products/:id`,
        inventory: `${env.emisellApiBaseUrl}/v1/products?view=inventory`,
      },
    };
  }

  async pullProductsAndImages(options: EmisellSyncOptions = {}): Promise<EmisellSyncResult> {
    const scopeCheck = hasGrantedScopes(['read_products']);
    if (!scopeCheck.ok) {
      throw new Error(`Missing required Emisell scope(s): ${scopeCheck.missing.join(', ')}`);
    }

    const baseUrl = (options.baseUrl || env.emisellApiBaseUrl).replace(/\/+$/, '');
    const token = options.accessToken || env.emisellAccessToken;

    if (!token) {
      throw new Error(
        'EMISELL_ACCESS_TOKEN is not configured. Provide an Emisell Access Token in .env or in the Sync form.'
      );
    }

    const productsEndpoint = `${baseUrl}/v1/products`;
    const response = await fetch(productsEndpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(
        `Emisell GET /v1/products failed (${response.status}): ${errText || response.statusText}`
      );
    }

    const body = (await response.json()) as
      | Array<Record<string, unknown>>
      | { products?: Array<Record<string, unknown>>; data?: Array<Record<string, unknown>> };

    const rawList = Array.isArray(body)
      ? body
      : Array.isArray(body.products)
      ? body.products
      : Array.isArray(body.data)
      ? body.data
      : [];

    let imagesUpdated = 0;
    let totalVariants = 0;

    for (const rawItem of rawList) {
      const mapped = mapEmisellProductToCatalog(rawItem);
      if (mapped.imageUrl !== FALLBACK_PLACEHOLDER_IMAGE) {
        imagesUpdated++;
      }
      totalVariants += mapped.variants.length;
      catalogRepo.upsertProduct(mapped);
    }

    await getSearchEngine().syncAllProducts();
    queryCache.invalidateAll();

    const now = new Date().toISOString();
    shopifySyncService.logWebhookEvent(
      'emisell/products.pull',
      `Pulled ${rawList.length} products (${imagesUpdated} real images) from ${productsEndpoint}`,
      true
    );

    return {
      syncedProducts: rawList.length,
      syncedVariants: totalVariants,
      imagesUpdated,
      sourceUrl: productsEndpoint,
      syncedAt: now,
    };
  }
}

export const emisellClient = new EmisellClientService();
