import crypto from 'node:crypto';
import { getDb, runInTransaction } from './connection.js';
import type {
  CatalogProduct,
  CollectionInfo,
  FilterDefinition,
  FilterValueGroup,
  MerchandisingRule,
  ProductVariant,
  RecommendationRule,
  SearchRedirect,
  StoreSettings,
  SynonymGroup,
} from '../../shared/types/index.js';

export class CatalogRepository {
  getAllCollections(): CollectionInfo[] {
    const db = getDb();
    const rows = db.prepare('SELECT handle, title, description FROM collections ORDER BY title ASC').all() as Array<{
      handle: string;
      title: string;
      description: string;
    }>;
    const products = this.getAllProducts();
    return rows.map((r) => ({
      ...r,
      productCount: products.filter((p) => p.collections.includes(r.handle)).length,
    }));
  }

  getAllProducts(): CatalogProduct[] {
    const db = getDb();
    const prodRows = db.prepare('SELECT * FROM products ORDER BY sales_count DESC').all() as Array<Record<string, unknown>>;
    const varRows = db.prepare('SELECT * FROM product_variants').all() as Array<Record<string, unknown>>;

    const variantsByProduct = new Map<string, ProductVariant[]>();
    for (const v of varRows) {
      const mapped: ProductVariant = {
        id: String(v.id),
        productId: String(v.product_id),
        shopifyVariantGid: String(v.shopify_variant_gid),
        sku: String(v.sku),
        title: String(v.title),
        color: String(v.color),
        size: String(v.size),
        material: String(v.material),
        price: Number(v.price),
        compareAtPrice: v.compare_at_price !== null ? Number(v.compare_at_price) : null,
        inventoryQuantity: Number(v.inventory_quantity),
      };
      const arr = variantsByProduct.get(mapped.productId) ?? [];
      arr.push(mapped);
      variantsByProduct.set(mapped.productId, arr);
    }

    return prodRows.map((p) => {
      const id = String(p.id);
      return {
        id,
        shopifyGid: String(p.shopify_gid),
        handle: String(p.handle),
        title: String(p.title),
        description: String(p.description),
        vendor: String(p.vendor),
        productType: String(p.product_type),
        collections: JSON.parse(String(p.collections_json)) as string[],
        tags: JSON.parse(String(p.tags_json)) as string[],
        metafields: JSON.parse(String(p.metafields_json)) as Record<string, string | undefined>,
        imageUrl: String(p.image_url),
        rating: Number(p.rating),
        reviewCount: Number(p.review_count),
        salesCount: Number(p.sales_count),
        variants: variantsByProduct.get(id) ?? [],
        updatedAt: String(p.updated_at),
      };
    });
  }

  getProductByIdOrHandle(idOrHandle: string): CatalogProduct | null {
    const all = this.getAllProducts();
    return all.find((p) => p.id === idOrHandle || p.handle === idOrHandle) ?? null;
  }

  updateProductImage(idOrHandle: string, imageUrl: string): CatalogProduct | null {
    const existing = this.getProductByIdOrHandle(idOrHandle);
    if (!existing) return null;
    const db = getDb();
    db.prepare('UPDATE products SET image_url = ?, updated_at = ? WHERE id = ?').run(
      imageUrl.trim(),
      new Date().toISOString(),
      existing.id
    );
    return this.getProductByIdOrHandle(existing.id);
  }

  updateVariantInventory(variantIdOrSku: string, newQuantity: number): ProductVariant | null {
    const db = getDb();
    const row = db
      .prepare('SELECT * FROM product_variants WHERE id = ? OR sku = ?')
      .get(variantIdOrSku, variantIdOrSku) as Record<string, unknown> | undefined;
    if (!row) return null;

    db.prepare('UPDATE product_variants SET inventory_quantity = ? WHERE id = ?').run(
      Math.max(0, Math.floor(newQuantity)),
      String(row.id)
    );
    db.prepare('UPDATE products SET updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      String(row.product_id)
    );

    const updated = db
      .prepare('SELECT * FROM product_variants WHERE id = ?')
      .get(String(row.id)) as Record<string, unknown>;

    return {
      id: String(updated.id),
      productId: String(updated.product_id),
      shopifyVariantGid: String(updated.shopify_variant_gid),
      sku: String(updated.sku),
      title: String(updated.title),
      color: String(updated.color),
      size: String(updated.size),
      material: String(updated.material),
      price: Number(updated.price),
      compareAtPrice: updated.compare_at_price !== null ? Number(updated.compare_at_price) : null,
      inventoryQuantity: Number(updated.inventory_quantity),
    };
  }

  upsertProduct(product: CatalogProduct): void {
    const db = getDb();
    runInTransaction(db, () => {
      db.prepare(`
        INSERT INTO products (
          id, shopify_gid, handle, title, description, vendor, product_type,
          collections_json, tags_json, metafields_json, image_url,
          rating, review_count, sales_count, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          handle = excluded.handle,
          title = excluded.title,
          description = excluded.description,
          vendor = excluded.vendor,
          product_type = excluded.product_type,
          collections_json = excluded.collections_json,
          tags_json = excluded.tags_json,
          metafields_json = excluded.metafields_json,
          image_url = excluded.image_url,
          updated_at = excluded.updated_at
      `).run(
        product.id,
        product.shopifyGid,
        product.handle,
        product.title,
        product.description,
        product.vendor,
        product.productType,
        JSON.stringify(product.collections),
        JSON.stringify(product.tags),
        JSON.stringify(product.metafields),
        product.imageUrl,
        product.rating,
        product.reviewCount,
        product.salesCount,
        new Date().toISOString()
      );

      db.prepare('DELETE FROM product_variants WHERE product_id = ?').run(product.id);
      const insertVar = db.prepare(`
        INSERT INTO product_variants (
          id, product_id, shopify_variant_gid, sku, title, color, size, material,
          price, compare_at_price, inventory_quantity
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const v of product.variants) {
        insertVar.run(
          v.id,
          product.id,
          v.shopifyVariantGid,
          v.sku,
          v.title,
          v.color,
          v.size,
          v.material,
          v.price,
          v.compareAtPrice,
          v.inventoryQuantity
        );
      }
    });
  }

  deleteProduct(productId: string): boolean {
    const db = getDb();
    const res = db.prepare('DELETE FROM products WHERE id = ? OR shopify_gid = ?').run(productId, productId);
    return res.changes > 0;
  }

  getFilterDefinitions(): FilterDefinition[] {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM filter_definitions ORDER BY position ASC').all() as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      key: String(r.key),
      label: String(r.label),
      sourceType: String(r.source_type) as FilterDefinition['sourceType'],
      displayType: String(r.display_type) as FilterDefinition['displayType'],
      position: Number(r.position),
      enabled: Number(r.enabled) === 1,
      collectionHandles: JSON.parse(String(r.collection_handles_json)) as string[],
    }));
  }

  saveFilterDefinitions(defs: FilterDefinition[]): FilterDefinition[] {
    const db = getDb();
    runInTransaction(db, () => {
      db.prepare('DELETE FROM filter_definitions').run();
      const stmt = db.prepare(`
        INSERT INTO filter_definitions (
          id, key, label, source_type, display_type, position, enabled, collection_handles_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      defs.forEach((f, idx) => {
        stmt.run(
          f.id || `flt_${crypto.randomUUID().slice(0, 8)}`,
          f.key,
          f.label,
          f.sourceType,
          f.displayType,
          idx + 1,
          f.enabled ? 1 : 0,
          JSON.stringify(f.collectionHandles ?? [])
        );
      });
    });
    return this.getFilterDefinitions();
  }

  getFilterValueGroups(): FilterValueGroup[] {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM filter_value_groups ORDER BY group_label ASC').all() as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      filterKey: String(r.filter_key),
      groupLabel: String(r.group_label),
      swatchHex: r.swatch_hex !== null ? String(r.swatch_hex) : null,
      rawValues: JSON.parse(String(r.raw_values_json)) as string[],
    }));
  }

  upsertFilterValueGroup(group: Omit<FilterValueGroup, 'id'> & { id?: string }): FilterValueGroup[] {
    const db = getDb();
    const id = group.id || `grp_${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(`
      INSERT INTO filter_value_groups (id, filter_key, group_label, swatch_hex, raw_values_json)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        filter_key = excluded.filter_key,
        group_label = excluded.group_label,
        swatch_hex = excluded.swatch_hex,
        raw_values_json = excluded.raw_values_json
    `).run(id, group.filterKey, group.groupLabel, group.swatchHex ?? null, JSON.stringify(group.rawValues));
    return this.getFilterValueGroups();
  }

  deleteFilterValueGroup(id: string): FilterValueGroup[] {
    const db = getDb();
    db.prepare('DELETE FROM filter_value_groups WHERE id = ?').run(id);
    return this.getFilterValueGroups();
  }

  getMerchandisingRules(): MerchandisingRule[] {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM merchandising_rules').all() as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      queries: JSON.parse(String(r.queries_json)) as string[],
      pinnedProductIds: JSON.parse(String(r.pinned_product_ids_json)) as string[],
      buriedProductIds: JSON.parse(String(r.buried_product_ids_json)) as string[],
      active: Number(r.active) === 1,
    }));
  }

  upsertMerchandisingRule(rule: Omit<MerchandisingRule, 'id'> & { id?: string }): MerchandisingRule[] {
    const db = getDb();
    const id = rule.id || `rule_${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(`
      INSERT INTO merchandising_rules (id, name, queries_json, pinned_product_ids_json, buried_product_ids_json, active)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        queries_json = excluded.queries_json,
        pinned_product_ids_json = excluded.pinned_product_ids_json,
        buried_product_ids_json = excluded.buried_product_ids_json,
        active = excluded.active
    `).run(
      id,
      rule.name,
      JSON.stringify(rule.queries.map((q) => q.trim().toLowerCase()).filter(Boolean)),
      JSON.stringify(rule.pinnedProductIds),
      JSON.stringify(rule.buriedProductIds),
      rule.active ? 1 : 0
    );
    return this.getMerchandisingRules();
  }

  deleteMerchandisingRule(id: string): MerchandisingRule[] {
    const db = getDb();
    db.prepare('DELETE FROM merchandising_rules WHERE id = ?').run(id);
    return this.getMerchandisingRules();
  }

  getSynonymGroups(): SynonymGroup[] {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM synonym_groups').all() as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      type: String(r.type) as SynonymGroup['type'],
      sourceTerm: r.source_term !== null ? String(r.source_term) : null,
      terms: JSON.parse(String(r.terms_json)) as string[],
      active: Number(r.active) === 1,
    }));
  }

  upsertSynonymGroup(syn: Omit<SynonymGroup, 'id'> & { id?: string }): SynonymGroup[] {
    const db = getDb();
    const id = syn.id || `syn_${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(`
      INSERT INTO synonym_groups (id, type, source_term, terms_json, active)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        type = excluded.type,
        source_term = excluded.source_term,
        terms_json = excluded.terms_json,
        active = excluded.active
    `).run(
      id,
      syn.type,
      syn.sourceTerm ? syn.sourceTerm.trim().toLowerCase() : null,
      JSON.stringify(syn.terms.map((t) => t.trim().toLowerCase()).filter(Boolean)),
      syn.active ? 1 : 0
    );
    return this.getSynonymGroups();
  }

  deleteSynonymGroup(id: string): SynonymGroup[] {
    const db = getDb();
    db.prepare('DELETE FROM synonym_groups WHERE id = ?').run(id);
    return this.getSynonymGroups();
  }

  getRedirects(): SearchRedirect[] {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM search_redirects').all() as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      triggerQueries: JSON.parse(String(r.trigger_queries_json)) as string[],
      targetUrl: String(r.target_url),
      description: String(r.description),
      active: Number(r.active) === 1,
    }));
  }

  upsertRedirect(red: Omit<SearchRedirect, 'id'> & { id?: string }): SearchRedirect[] {
    const db = getDb();
    const id = red.id || `red_${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(`
      INSERT INTO search_redirects (id, trigger_queries_json, target_url, description, active)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        trigger_queries_json = excluded.trigger_queries_json,
        target_url = excluded.target_url,
        description = excluded.description,
        active = excluded.active
    `).run(
      id,
      JSON.stringify(red.triggerQueries.map((q) => q.trim().toLowerCase()).filter(Boolean)),
      red.targetUrl.trim(),
      red.description.trim(),
      red.active ? 1 : 0
    );
    return this.getRedirects();
  }

  deleteRedirect(id: string): SearchRedirect[] {
    const db = getDb();
    db.prepare('DELETE FROM search_redirects WHERE id = ?').run(id);
    return this.getRedirects();
  }

  getRecommendationRules(): RecommendationRule[] {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM recommendation_rules').all() as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      productId: String(r.product_id),
      relatedMode: String(r.related_mode) as RecommendationRule['relatedMode'],
      relatedProductIds: JSON.parse(String(r.related_product_ids_json)) as string[],
      complementaryProductIds: JSON.parse(String(r.complementary_product_ids_json)) as string[],
    }));
  }

  getRecommendationRuleForProduct(productId: string): RecommendationRule {
    const rules = this.getRecommendationRules();
    return (
      rules.find((r) => r.productId === productId) ?? {
        productId,
        relatedMode: 'auto_and_manual',
        relatedProductIds: [],
        complementaryProductIds: [],

      }
    );
  }

  upsertRecommendationRule(rule: RecommendationRule): RecommendationRule {
    const db = getDb();
    db.prepare(`
      INSERT INTO recommendation_rules (product_id, related_mode, related_product_ids_json, complementary_product_ids_json)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(product_id) DO UPDATE SET
        related_mode = excluded.related_mode,
        related_product_ids_json = excluded.related_product_ids_json,
        complementary_product_ids_json = excluded.complementary_product_ids_json
    `).run(
      rule.productId,
      rule.relatedMode,
      JSON.stringify(rule.relatedProductIds.slice(0, 10)),
      JSON.stringify(rule.complementaryProductIds.slice(0, 10))
    );
    return this.getRecommendationRuleForProduct(rule.productId);
  }

  getStoreSettings(): StoreSettings {
    const db = getDb();
    const row = db.prepare('SELECT settings_json FROM store_settings WHERE id = 1').get() as
      | { settings_json: string }
      | undefined;
    if (!row) {
      return {
        variantLevelStockAccuracy: true,
        hideOutOfStockProducts: false,
        demoteOutOfStockInSearch: true,
        exactSkuPriority: true,
        semanticHybridSearch: true,
        emptyFilterBehavior: 'hide',
      };
    }
    return JSON.parse(row.settings_json) as StoreSettings;
  }

  saveStoreSettings(patch: Partial<StoreSettings>): StoreSettings {
    const db = getDb();
    const merged = { ...this.getStoreSettings(), ...patch };
    db.prepare(`
      INSERT INTO store_settings (id, settings_json) VALUES (1, ?)
      ON CONFLICT(id) DO UPDATE SET settings_json = excluded.settings_json
    `).run(JSON.stringify(merged));
    return merged;
  }


  exportShopifyDiscoveryMetafields(productId: string): Record<string, unknown> {
    const product = this.getProductByIdOrHandle(productId);
    if (!product) return {};
    const rules = this.getMerchandisingRules().filter(
      (r) => r.active && r.pinnedProductIds.includes(product.id)
    );
    const boostQueries = Array.from(new Set(rules.flatMap((r) => r.queries)));
    const recRule = this.getRecommendationRuleForProduct(product.id);
    const allProducts = this.getAllProducts();
    const idToGid = new Map(allProducts.map((p) => [p.id, p.shopifyGid]));

    return {
      ownerId: product.shopifyGid,
      metafields: [
        {
          namespace: 'shopify--discovery--product_search_boost',
          key: 'queries',
          type: 'list.single_line_text_field',
          value: JSON.stringify(boostQueries),
        },
        {
          namespace: 'shopify--discovery--product_recommendation',
          key: 'related_products_display',
          type: 'single_line_text_field',
          value: recRule.relatedMode,
        },
        {
          namespace: 'shopify--discovery--product_recommendation',
          key: 'related_products',
          type: 'list.product_reference',
          value: JSON.stringify(recRule.relatedProductIds.map((id) => idToGid.get(id)).filter(Boolean)),
        },
        {
          namespace: 'shopify--discovery--product_recommendation',
          key: 'complementary_products',
          type: 'list.product_reference',
          value: JSON.stringify(recRule.complementaryProductIds.map((id) => idToGid.get(id)).filter(Boolean)),
        },
      ],
    };
  }
}

export const catalogRepo = new CatalogRepository();
