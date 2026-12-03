import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

process.env.NODE_ENV = 'test';
process.env.DATABASE_PATH = './data/test_meridian.sqlite';

const testDbFile = path.resolve(process.cwd(), 'data', 'test_meridian.sqlite');
if (fs.existsSync(testDbFile)) {
  fs.unlinkSync(testDbFile);
}

const { getDb } = await import('../database/connection.js');
const { ensureSeeded } = await import('../database/seed.js');
const { catalogRepo } = await import('../database/repository.js');
const { getSearchEngine } = await import('../engines/index.js');
const { recommendationService } = await import('../services/recommendation.service.js');
const { shopifySyncService } = await import('../services/shopifySync.service.js');
const { QueryCacheService } = await import('../services/cache.service.js');
const { IndexingJobQueue } = await import('../services/jobQueue.service.js');
const { extractImageUrlFromJsonPayload, extractOgImageFromHtml } = await import(
  '../services/imageResolver.service.js'
);
const { EMISELL_REQUIRED_SCOPES, hasGrantedScopes } = await import('../middleware/scopeGuard.js');
const { mapEmisellProductToCatalog } = await import('../services/emisellClient.service.js');

async function runTests(): Promise<void> {
  const db = getDb();
  ensureSeeded(db);
  const engine = getSearchEngine();
  await engine.syncAllProducts();

  console.log('1. Testing Deterministic Exact SKU Lookup...');
  const skuRes = await engine.search({ query: 'MRD-SHL-001-NVY-S' });
  assert.ok(skuRes.hits.length >= 1, 'Should match SKU');
  assert.equal(skuRes.hits[0].product.id, 'prod_alpine_shell');
  assert.equal(skuRes.hits[0].matchType, 'exact_sku');
  assert.equal(skuRes.hits[0].matchedSku, 'MRD-SHL-001-NVY-S');

  console.log('2. Testing Damerau-Levenshtein Typo Tolerance ("watrproof")...');
  const typoRes = await engine.search({ query: 'watrproof' });
  assert.equal(typoRes.correctedQuery, 'waterproof');
  assert.ok(typoRes.totalHits >= 2, 'Typo-corrected waterproof query should return shell & boots');

  console.log('3. Testing Bilingual Synonym Expansion ("jas hujan")...');
  const synRes = await engine.search({ query: 'jas hujan' });
  assert.ok(synRes.expandedTerms.includes('raincoat'), 'Should expand bidirectional rainwear group');
  assert.ok(synRes.totalHits >= 2, 'Should surface waterproof shells via synonym expansion');

  console.log('4. Testing Keyword URL Redirect ("kebijakan retur")...');
  const redRes = await engine.search({ query: 'kebijakan retur' });
  assert.equal(redRes.redirectUrl, '/pages/returns-and-lifetime-warranty');

  console.log('5. Testing Pin/Boost & Bury Merchandising Rules ("waterproof")...');
  const boostRes = await engine.search({ query: 'waterproof' });
  assert.equal(boostRes.hits[0].product.id, 'prod_alpine_shell', 'Pinned product must rank #1');
  assert.equal(boostRes.hits[0].isPinned, true);
  const ponchoHit = boostRes.hits.find((h) => h.product.id === 'prod_archive_poncho');
  assert.ok(ponchoHit && ponchoHit.isBuried, 'Archive poncho should be marked buried/demoted');

  console.log('6. Testing Variant-Level Stock Accuracy vs Legacy Shopify Product-Level Bug...');
  // Ridge 3L Storm Shell has Midnight Navy S (stock=9), Midnight Navy M (stock=0), Forest Olive M (stock=7).
  // Under Variant-Level Accuracy: Color="Blue" AND Size="M" AND inStockOnly=true MUST EXCLUDE prod_alpine_shell
  // (while keeping Solstice Packable Wind Anorak which has Cobalt / Size M in stock = 14!)
  catalogRepo.saveStoreSettings({ variantLevelStockAccuracy: true });
  const accurateFilterRes = await engine.search({
    collectionHandle: 'outerwear-apparel',
    filters: {
      inStockOnly: true,
      selections: { color: ['Blue'], size: ['M'] },
    },
  });
  const shellInAccurate = accurateFilterRes.hits.some((h) => h.product.id === 'prod_alpine_shell');
  const anorakInAccurate = accurateFilterRes.hits.some((h) => h.product.id === 'prod_cobalt_anorak');
  assert.equal(
    shellInAccurate,
    false,
    'Variant-Level Accuracy MUST NOT return Ridge Shell when Navy/M has 0 stock'
  );
  assert.equal(
    anorakInAccurate,
    true,
    'Variant-Level Accuracy MUST return Solstice Anorak because Cobalt/M has 14 stock'
  );

  // Switch to Legacy Product-Level Mode -> reproduces native Shopify false-positive
  catalogRepo.saveStoreSettings({ variantLevelStockAccuracy: false });
  const legacyFilterRes = await engine.search({
    collectionHandle: 'outerwear-apparel',
    filters: {
      inStockOnly: true,
      selections: { color: ['Blue'], size: ['M'] },
    },
  });
  const shellInLegacy = legacyFilterRes.hits.some((h) => h.product.id === 'prod_alpine_shell');
  assert.equal(
    shellInLegacy,
    true,
    'Legacy mode reproduces parent-level false positive when Navy/S and Olive/M exist'
  );

  // Restore Variant-Level Accuracy and fire HMAC-verified Shopify inventory webhook restocking MRD-SHL-001-NVY-M to 10!
  catalogRepo.saveStoreSettings({ variantLevelStockAccuracy: true });
  const rawPayload = JSON.stringify({ sku: 'MRD-SHL-001-NVY-M', available: 10 });
  const validHmac = shopifySyncService.signPayloadForSimulation(rawPayload);
  assert.equal(
    shopifySyncService.verifyShopifyHmac(Buffer.from(rawPayload, 'utf8'), validHmac),
    true,
    'HMAC-SHA256 verification must pass'
  );
  await shopifySyncService.processWebhook(
    'inventory_levels/update',
    JSON.parse(rawPayload),
    true
  );

  const afterRestockRes = await engine.search({
    collectionHandle: 'outerwear-apparel',
    filters: {
      inStockOnly: true,
      selections: { color: ['Blue'], size: ['M'] },
    },
  });
  assert.equal(
    afterRestockRes.hits.some((h) => h.product.id === 'prod_alpine_shell'),
    true,
    'After webhook restock of MRD-SHL-001-NVY-M, Ridge Shell must immediately appear in Blue + Size M!'
  );

  console.log('7. Testing Product Recommendations & Shopify Reserved Metafield Export...');
  const recs = recommendationService.getRecommendations('prod_alpine_shell');
  assert.ok(recs, 'Recommendations must resolve');
  assert.ok(recs.complementary.length >= 2, 'Complementary pairings must populate');
  assert.ok(recs.related.length >= 2, 'Blended related products must populate');

  const mfExport = catalogRepo.exportShopifyDiscoveryMetafields('prod_alpine_shell') as {
    metafields: Array<{ namespace: string; key: string }>;
  };
  assert.ok(
    mfExport.metafields.some(
      (m) => m.namespace === 'shopify--discovery--product_search_boost' && m.key === 'queries'
    ),
    'Must export shopify--discovery--product_search_boost metafield'
  );

  console.log('8. Testing LRU/TTL Query Cache & Automatic Invalidation...');
  const cache = new QueryCacheService(50, 10_000);
  assert.equal(cache.get('search:waterproof'), undefined);
  cache.set('search:waterproof', { totalHits: 3 });
  assert.deepEqual(cache.get('search:waterproof'), { totalHits: 3 });
  assert.equal(cache.getStats().hits, 1);
  cache.invalidateAll();
  assert.equal(cache.get('search:waterproof'), undefined);
  assert.equal(cache.getStats().invalidations, 1);

  console.log('9. Testing Async Job Queue Retry & Idempotency Deduplication...');
  const queue = new IndexingJobQueue();
  let flakyAttempts = 0;
  const retryRes = await queue.enqueue({
    jobName: 'webhook:inventory_levels/update',
    idempotencyKey: 'wh_evt_1001',
    maxAttempts: 3,
    handler: async () => {
      flakyAttempts++;
      if (flakyAttempts < 2) throw new Error('Transient SQLite busy');
      return { ok: true };
    },
  });
  assert.equal(retryRes.deduplicated, false);
  assert.equal(flakyAttempts, 2, 'Job queue must retry transient failure');

  const dupRes = await queue.enqueue({
    jobName: 'webhook:inventory_levels/update',
    idempotencyKey: 'wh_evt_1001',
    handler: async () => ({ ok: true }),
  });
  assert.equal(dupRes.deduplicated, true, 'Duplicate webhook idempotency key must be skipped');
  assert.equal(queue.getStats().deduplicated, 1);

  console.log('10. Testing Product CDN Image Update Endpoint Repository...');
  const newUrl = 'https://cdn.shopify.com/s/files/1/9999/products/ridge-shell-v2.webp';
  const updatedProd = catalogRepo.updateProductImage('prod_alpine_shell', newUrl);
  assert.ok(updatedProd, 'Product should exist');
  assert.equal(updatedProd.imageUrl, newUrl);

  console.log('11. Testing Emisell Required Scopes (Alphabetical) & Product/Image Mapper...');
  const sortedScopes = [...EMISELL_REQUIRED_SCOPES].sort();
  assert.deepEqual([...EMISELL_REQUIRED_SCOPES], sortedScopes, 'Emisell scopes must be alphabetical');
  const scopeStatus = hasGrantedScopes(['read_products', 'read_inventory']);
  assert.equal(scopeStatus.ok, true, 'Default granted scopes must satisfy read_products & read_inventory');

  const mappedEmisell = mapEmisellProductToCatalog({
    id: 'emi_9001',
    title: 'Emisell Canvas Field Pack',
    vendor: 'Emisell Studio',
    product_type: 'Bags',
    images: [{ src: 'https://cdn.emisell.dev/products/canvas-pack.webp' }],
    variants: [
      { id: 'emi_v1', sku: 'EMI-PCK-01', title: 'Olive / OS', option1: 'Olive', price: '185.00', inventory_quantity: 14 },
    ],
  });
  assert.equal(mappedEmisell.imageUrl, 'https://cdn.emisell.dev/products/canvas-pack.webp');
  assert.equal(mappedEmisell.variants[0].sku, 'EMI-PCK-01');
  assert.equal(mappedEmisell.variants[0].inventoryQuantity, 14);

  console.log('12. Testing Image Resolver (JSON/HTML og:image) & End-to-End DB -> Search + Recommendations Sync...');
  assert.equal(
    extractImageUrlFromJsonPayload({
      product: { featuredImage: { url: 'https://cdn.shopify.com/s/files/1/demo.jpg' } },
    }),
    'https://cdn.shopify.com/s/files/1/demo.jpg'
  );
  assert.equal(
    extractOgImageFromHtml(
      '<html><head><meta property="og:image" content="/assets/hero.webp" /></head></html>',
      'https://shop.example.com/products/jacket'
    ),
    'https://shop.example.com/assets/hero.webp'
  );
  const sockOriginal = catalogRepo.getProductByIdOrHandle('prod_merino_socks')!;
  const verifiedTestUrl = 'https://cdn.shopify.com/s/files/1/0000/verified-merino-test.webp';
  catalogRepo.updateProductImage('prod_merino_socks', verifiedTestUrl);
  const activeEngine = getSearchEngine();
  await activeEngine.syncAllProducts();
  const searchAfterImg = await activeEngine.search({ query: 'merino', sort: 'relevance' });
  const sockInSearch = searchAfterImg.hits.find((h) => h.product.id === 'prod_merino_socks');
  assert.ok(sockInSearch, 'Updated product must appear in Search');
  assert.equal(sockInSearch.product.imageUrl, verifiedTestUrl, 'Search index must reflect updated DB imageUrl');
  const recsAfterImg = recommendationService.getRecommendations('prod_alpine_shell')!;
  const sockInRecs = [...recsAfterImg.complementary, ...recsAfterImg.related].find(
    (r) => r.product.id === 'prod_merino_socks'
  );
  assert.ok(sockInRecs, 'Updated product must appear in Recommendations');
  assert.equal(sockInRecs.product.imageUrl, verifiedTestUrl, 'Recommendations must reflect updated DB imageUrl');
  // Restore original seed image
  catalogRepo.updateProductImage('prod_merino_socks', sockOriginal.imageUrl);
  await activeEngine.syncAllProducts();

  console.log('ALL 12 BACKEND ENGINE, CACHE, QUEUE, EMISELL, IMAGE RESOLVER & WEBHOOK SUITES PASSED SUCCESSFULLY.');
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
