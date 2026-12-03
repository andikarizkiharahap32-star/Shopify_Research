import { performance } from 'node:perf_hooks';
import { catalogRepo } from '../database/repository.js';
import { SEMANTIC_CONCEPT_CLUSTERS, editDistance, tokenize } from './textAnalysis.js';
import type { ISearchEngine } from './contracts.js';
import type {
  ActiveFiltersPayload,
  CatalogProduct,
  FacetBucket,
  FacetGroup,
  FilterDefinition,
  FilterValueGroup,
  PredictiveSearchResponse,
  ProductVariant,
  ScoredProductHit,
  SearchRequest,
  SearchResponse,
  StoreSettings,
} from '../../shared/types/index.js';

export class EmbeddedHybridSearchEngine implements ISearchEngine {
  readonly providerName = 'embedded-hybrid' as const;
  private vocabulary = new Set<string>();

  async syncAllProducts(): Promise<{ products: number; variants: number }> {
    const products = catalogRepo.getAllProducts();
    this.rebuildVocabulary(products);
    const variants = products.reduce((sum, p) => sum + p.variants.length, 0);
    return { products: products.length, variants };
  }

  private rebuildVocabulary(products: CatalogProduct[]): void {
    this.vocabulary.clear();
    for (const p of products) {
      const tokens = tokenize(
        `${p.title} ${p.vendor} ${p.productType} ${p.tags.join(' ')} ${p.description}`
      );
      for (const t of tokens) {
        if (t.length >= 3) this.vocabulary.add(t);
      }
    }
  }

  private checkRedirect(rawQuery: string): string | null {
    const normalized = rawQuery.trim().toLowerCase();
    if (!normalized) return null;
    const redirects = catalogRepo.getRedirects().filter((r) => r.active);
    for (const red of redirects) {
      if (red.triggerQueries.some((q) => q === normalized || normalized.includes(q))) {
        return red.targetUrl;
      }
    }
    return null;
  }

  private expandSynonymsAndTypos(rawQuery: string): {
    baseTokens: string[];
    expandedTerms: string[];
    correctedQuery: string | null;
  } {
    const rawLower = rawQuery.trim().toLowerCase();
    const baseTokens = tokenize(rawLower);
    if (baseTokens.length === 0) {
      return { baseTokens: [], expandedTerms: [], correctedQuery: null };
    }

    const correctedTokens: string[] = [];
    let didCorrect = false;
    for (const token of baseTokens) {
      if (token.length < 4 || this.vocabulary.has(token) || /\d/.test(token)) {
        correctedTokens.push(token);
        continue;
      }
      let bestCandidate = token;
      let bestDist = 3;
      const maxAllowed = token.length >= 7 ? 2 : 1;
      for (const vocabWord of this.vocabulary) {
        if (Math.abs(vocabWord.length - token.length) > maxAllowed) continue;
        const dist = editDistance(token, vocabWord);
        if (dist <= maxAllowed && dist < bestDist) {
          bestDist = dist;
          bestCandidate = vocabWord;
        }
      }
      if (bestCandidate !== token) {
        didCorrect = true;
      }
      correctedTokens.push(bestCandidate);
    }

    const expandedSet = new Set<string>();
    const synonymGroups = catalogRepo.getSynonymGroups().filter((s) => s.active);

    const workingPhrase = correctedTokens.join(' ');
    for (const syn of synonymGroups) {
      if (syn.type === 'bidirectional') {
        const matched = syn.terms.some(
          (term) => workingPhrase.includes(term) || correctedTokens.includes(term)
        );
        if (matched) {
          for (const t of syn.terms) {
            expandedSet.add(t);
          }
        }
      } else if (syn.type === 'one_way' && syn.sourceTerm) {
        if (workingPhrase.includes(syn.sourceTerm) || correctedTokens.includes(syn.sourceTerm)) {
          for (const t of syn.terms) {
            expandedSet.add(t);
          }
        }
      }
    }

    return {
      baseTokens: correctedTokens,
      expandedTerms: Array.from(expandedSet),
      correctedQuery: didCorrect ? correctedTokens.join(' ') : null,
    };
  }

  private mapRawValueToGroup(
    filterKey: string,
    rawVal: string,
    groups: FilterValueGroup[]
  ): { value: string; swatchHex: string | null; groupedRawValues: string[] } {
    for (const grp of groups) {
      if (
        grp.filterKey === filterKey &&
        grp.rawValues.some((rv) => rv.toLowerCase() === rawVal.toLowerCase())
      ) {
        return {
          value: grp.groupLabel,
          swatchHex: grp.swatchHex,
          groupedRawValues: grp.rawValues,
        };
      }
    }
    return { value: rawVal, swatchHex: null, groupedRawValues: [rawVal] };
  }

  /**
   * Evaluates active facet filters against a product.
   * When variantLevelStockAccuracy is enabled, at least one variant must satisfy
   * all selected variant filters and stock rules together; otherwise attributes
   * are checked independently across the product.
   */
  private evaluateProductFilters(
    product: CatalogProduct,
    filters: ActiveFiltersPayload | undefined,
    settings: StoreSettings,
    valueGroups: FilterValueGroup[],
    omitFilterKey?: string
  ): { matches: boolean; matchingVariants: ProductVariant[]; inStockForFilter: boolean } {
    const activeSelections = filters?.selections ?? {};
    const inStockOnly = Boolean(filters?.inStockOnly) || settings.hideOutOfStockProducts;
    const minPrice = filters?.minPrice;
    const maxPrice = filters?.maxPrice;

    // 1. Check product-level filters (vendor, productType, metafield.*)
    for (const [key, selectedVals] of Object.entries(activeSelections)) {
      if (key === omitFilterKey || !selectedVals || selectedVals.length === 0) continue;

      if (key === 'vendor') {
        if (!selectedVals.includes(product.vendor)) {
          return { matches: false, matchingVariants: [], inStockForFilter: false };
        }
      } else if (key === 'productType') {
        if (!selectedVals.includes(product.productType)) {
          return { matches: false, matchingVariants: [], inStockForFilter: false };
        }
      } else if (key.startsWith('metafield.')) {
        const mfKey = key.slice('metafield.'.length);
        const prodVal = product.metafields[mfKey];
        if (!prodVal || !selectedVals.includes(prodVal)) {
          return { matches: false, matchingVariants: [], inStockForFilter: false };
        }
      }
    }

    // 2. Variant-level evaluation
    if (settings.variantLevelStockAccuracy) {
      const matchingVariants = product.variants.filter((variant) => {
        if (inStockOnly && variant.inventoryQuantity <= 0) return false;
        if (minPrice !== undefined && variant.price < minPrice) return false;
        if (maxPrice !== undefined && variant.price > maxPrice) return false;

        for (const [key, selectedVals] of Object.entries(activeSelections)) {
          if (key === omitFilterKey || !selectedVals || selectedVals.length === 0) continue;
          if (key === 'color' || key === 'size' || key === 'material') {
            const rawAttr = variant[key];
            const mapped = this.mapRawValueToGroup(key, rawAttr, valueGroups);
            if (!selectedVals.includes(mapped.value) && !selectedVals.includes(rawAttr)) {
              return false;
            }
          }
        }
        return true;
      });

      const inStockForFilter = matchingVariants.some((v) => v.inventoryQuantity > 0);
      if (inStockOnly && !inStockForFilter) {
        return { matches: false, matchingVariants: [], inStockForFilter: false };
      }

      return {
        matches: matchingVariants.length > 0,
        matchingVariants,
        inStockForFilter,
      };
    } else {
      // Legacy Product-Level evaluation (simulating native Shopify Search & Discovery quirk)
      const anyProductStock = product.variants.some((v) => v.inventoryQuantity > 0);
      if (inStockOnly && !anyProductStock) {
        return { matches: false, matchingVariants: [], inStockForFilter: false };
      }
      if (minPrice !== undefined && !product.variants.some((v) => v.price >= minPrice)) {
        return { matches: false, matchingVariants: [], inStockForFilter: false };
      }
      if (maxPrice !== undefined && !product.variants.some((v) => v.price <= maxPrice)) {
        return { matches: false, matchingVariants: [], inStockForFilter: false };
      }

      for (const [key, selectedVals] of Object.entries(activeSelections)) {
        if (key === omitFilterKey || !selectedVals || selectedVals.length === 0) continue;
        if (key === 'color' || key === 'size' || key === 'material') {
          const anyVariantHasAttr = product.variants.some((v) => {
            const mapped = this.mapRawValueToGroup(key, v[key], valueGroups);
            return selectedVals.includes(mapped.value) || selectedVals.includes(v[key]);
          });
          if (!anyVariantHasAttr) {
            return { matches: false, matchingVariants: [], inStockForFilter: false };
          }
        }
      }

      return {
        matches: true,
        matchingVariants: product.variants,
        inStockForFilter: anyProductStock,
      };
    }
  }

  private scoreProductAgainstQuery(
    product: CatalogProduct,
    rawQuery: string,
    baseTokens: string[],
    expandedTerms: string[],
    settings: StoreSettings
  ): {
    score: number;
    matchedSku: string | null;
    matchType: ScoredProductHit['matchType'];
    isPinned: boolean;
    isBuried: boolean;
  } {
    const trimmed = rawQuery.trim();
    const rules = catalogRepo.getMerchandisingRules().filter((r) => r.active);
    let isPinned = false;
    let isBuried = false;

    if (trimmed.length > 0) {
      const qLower = trimmed.toLowerCase();
      for (const rule of rules) {
        const ruleTriggered = rule.queries.some(
          (rq) => qLower === rq || qLower.includes(rq) || baseTokens.includes(rq)
        );
        if (ruleTriggered) {
          if (rule.pinnedProductIds.includes(product.id)) isPinned = true;
          if (rule.buriedProductIds.includes(product.id)) isBuried = true;
        }
      }
    }

    if (!trimmed) {
      return {
        score: product.salesCount * 0.1 + product.rating * 10,
        matchedSku: null,
        matchType: 'browse',
        isPinned: false,
        isBuried: false,
      };
    }

    // Exact or prefix SKU match takes precedence over semantic ranking
    const upperQuery = trimmed.toUpperCase();
    const skuVariant = product.variants.find(
      (v) => v.sku.toUpperCase() === upperQuery || (upperQuery.length >= 5 && v.sku.toUpperCase().startsWith(upperQuery))
    );
    if (skuVariant && settings.exactSkuPriority) {
      return {
        score: 10000,
        matchedSku: skuVariant.sku,
        matchType: 'exact_sku',
        isPinned,
        isBuried,
      };
    }

    // Lexical field scoring + synonym expansion
    const titleLower = product.title.toLowerCase();
    const vendorLower = product.vendor.toLowerCase();
    const typeLower = product.productType.toLowerCase();
    const tagsLower = product.tags.map((t) => t.toLowerCase());
    const descLower = product.description.toLowerCase();
    const variantBlob = product.variants
      .map((v) => `${v.sku} ${v.color} ${v.size} ${v.material}`)
      .join(' ')
      .toLowerCase();
    const metafieldBlob = Object.values(product.metafields).filter(Boolean).join(' ').toLowerCase();

    let lexicalScore = 0;
    let matchedTokenCount = 0;

    for (const token of baseTokens) {
      let tokenScore = 0;
      if (titleLower.includes(token)) tokenScore += 42;
      if (tagsLower.some((t) => t.includes(token))) tokenScore += 28;
      if (typeLower.includes(token)) tokenScore += 24;
      if (vendorLower.includes(token)) tokenScore += 22;
      if (variantBlob.includes(token)) tokenScore += 18;
      if (metafieldBlob.includes(token)) tokenScore += 15;
      if (descLower.includes(token)) tokenScore += 10;

      if (tokenScore > 0) {
        matchedTokenCount++;
        lexicalScore += tokenScore;
      }
    }

    // Synonym expansion hits
    let synonymScore = 0;
    for (const synTerm of expandedTerms) {
      if (
        titleLower.includes(synTerm) ||
        tagsLower.some((t) => t.includes(synTerm)) ||
        typeLower.includes(synTerm) ||
        descLower.includes(synTerm)
      ) {
        synonymScore += 26;
      }
    }

    // Semantic concept expansion
    let semanticScore = 0;
    if (settings.semanticHybridSearch) {
      for (const cluster of SEMANTIC_CONCEPT_CLUSTERS) {
        const triggered = cluster.triggers.some(
          (tr) => baseTokens.includes(tr) || trimmed.toLowerCase().includes(tr)
        );
        if (triggered) {
          for (const concept of cluster.concepts) {
            if (
              titleLower.includes(concept) ||
              tagsLower.some((t) => t.includes(concept)) ||
              descLower.includes(concept) ||
              metafieldBlob.includes(concept)
            ) {
              semanticScore += 14;
            }
          }
        }
      }
    }

    let totalScore = lexicalScore + synonymScore + semanticScore;

    // Require all base tokens if multi-word lexical query unless synonym/semantic/pinned matched
    if (baseTokens.length > 1 && matchedTokenCount < baseTokens.length && synonymScore === 0 && semanticScore === 0 && !isPinned) {
      totalScore = matchedTokenCount > 0 ? totalScore * 0.25 : 0;
      if (matchedTokenCount === 0) totalScore = 0;
    }

    if (isPinned) {
      totalScore += 5000;
    }
    if (isBuried && totalScore > 0) {
      totalScore = Math.max(1, totalScore * 0.08);
    }

    const matchType: ScoredProductHit['matchType'] = isPinned
      ? 'pinned_boost'
      : lexicalScore > 0 || synonymScore > 0
      ? 'lexical_typo'
      : 'semantic_concept';

    return {
      score: totalScore,
      matchedSku: skuVariant ? skuVariant.sku : null,
      matchType,
      isPinned,
      isBuried,
    };
  }

  private buildFacets(
    queryMatchedProducts: CatalogProduct[],
    collectionHandle: string | undefined,
    filters: ActiveFiltersPayload | undefined,
    settings: StoreSettings,
    filterDefs: FilterDefinition[],
    valueGroups: FilterValueGroup[]
  ): FacetGroup[] {
    const applicableDefs = filterDefs.filter((f) => {
      if (!f.enabled) return false;
      if (f.collectionHandles.length === 0) return true;
      if (!collectionHandle) return true;
      return f.collectionHandles.includes(collectionHandle);
    });

    const groups: FacetGroup[] = [];

    for (const def of applicableDefs) {
      // Compute disjunctive facet counts (omit the current filter's own selection so users can pick OR values!)
      const candidateProducts = queryMatchedProducts.filter(
        (p) => this.evaluateProductFilters(p, filters, settings, valueGroups, def.key).matches
      );

      if (def.displayType === 'price_range') {
        const prices = candidateProducts.flatMap((p) => p.variants.map((v) => v.price));
        const minBound = prices.length > 0 ? Math.min(...prices) : 0;
        const maxBound = prices.length > 0 ? Math.max(...prices) : 500;
        groups.push({
          key: def.key,
          label: def.label,
          displayType: def.displayType,
          sourceType: def.sourceType,
          buckets: [],
          minBound,
          maxBound,
        });
        continue;
      }

      const bucketMap = new Map<string, FacetBucket>();

      // Seed all possible catalog values if emptyFilterBehavior !== 'hide'
      if (settings.emptyFilterBehavior !== 'hide') {
        for (const p of queryMatchedProducts) {
          this.collectFacetValuesForProduct(p, def, valueGroups, settings, undefined, (val, hex, rawList) => {
            if (!bucketMap.has(val)) {
              bucketMap.set(val, { value: val, label: val, count: 0, swatchHex: hex, groupedRawValues: rawList });
            }
          });
        }
      }

      for (const product of candidateProducts) {
        const evalRes = this.evaluateProductFilters(product, filters, settings, valueGroups, def.key);
        const variantsScope = settings.variantLevelStockAccuracy ? evalRes.matchingVariants : product.variants;
        const seenForProduct = new Set<string>();

        this.collectFacetValuesForProduct(
          product,
          def,
          valueGroups,
          settings,
          variantsScope,
          (val, hex, rawList) => {
            if (seenForProduct.has(val)) return;
            seenForProduct.add(val);
            const existing = bucketMap.get(val);
            if (existing) {
              existing.count += 1;
            } else {
              bucketMap.set(val, {
                value: val,
                label: val,
                count: 1,
                swatchHex: hex,
                groupedRawValues: rawList,
              });
            }
          }
        );
      }

      let buckets = Array.from(bucketMap.values());
      if (settings.emptyFilterBehavior === 'hide') {
        buckets = buckets.filter((b) => b.count > 0);
      } else if (settings.emptyFilterBehavior === 'bottom') {
        buckets.sort((a, b) => {
          if (a.count === 0 && b.count > 0) return 1;
          if (b.count === 0 && a.count > 0) return -1;
          return b.count - a.count || a.label.localeCompare(b.label);
        });
      } else {
        buckets.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
      }

      if (settings.emptyFilterBehavior === 'hide') {
        buckets.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
      }

      groups.push({
        key: def.key,
        label: def.label,
        displayType: def.displayType,
        sourceType: def.sourceType,
        buckets,
      });
    }

    return groups;
  }

  private collectFacetValuesForProduct(
    product: CatalogProduct,
    def: FilterDefinition,
    valueGroups: FilterValueGroup[],
    settings: StoreSettings,
    variantsOverride: ProductVariant[] | undefined,
    onValue: (val: string, hex: string | null, rawList: string[]) => void
  ): void {
    const variants = variantsOverride ?? product.variants;
    if (def.key === 'vendor') {
      onValue(product.vendor, null, [product.vendor]);
    } else if (def.key === 'productType') {
      onValue(product.productType, null, [product.productType]);
    } else if (def.key.startsWith('metafield.')) {
      const mfKey = def.key.slice('metafield.'.length);
      const val = product.metafields[mfKey];
      if (val) onValue(val, null, [val]);
    } else if (def.key === 'color' || def.key === 'size' || def.key === 'material') {
      for (const v of variants) {
        if (settings.hideOutOfStockProducts && v.inventoryQuantity <= 0) continue;
        const raw = v[def.key];
        const mapped = this.mapRawValueToGroup(def.key, raw, valueGroups);
        onValue(mapped.value, mapped.swatchHex, mapped.groupedRawValues);
      }
    }
  }

  async search(request: SearchRequest): Promise<SearchResponse> {
    const start = performance.now();
    const allProducts = catalogRepo.getAllProducts();
    if (this.vocabulary.size === 0) {
      this.rebuildVocabulary(allProducts);
    }

    const settings = catalogRepo.getStoreSettings();
    const filterDefs = catalogRepo.getFilterDefinitions();
    const valueGroups = catalogRepo.getFilterValueGroups();
    const rawQuery = request.query?.trim() ?? '';

    const redirectUrl = rawQuery ? this.checkRedirect(rawQuery) : null;
    const { baseTokens, expandedTerms, correctedQuery } = this.expandSynonymsAndTypos(rawQuery);

    // 1. Scope by collection if provided
    const collectionScoped = request.collectionHandle
      ? allProducts.filter((p) => p.collections.includes(request.collectionHandle!))
      : allProducts;

    // 2. Score against query
    const queryMatched: Array<{
      product: CatalogProduct;
      score: number;
      matchedSku: string | null;
      matchType: ScoredProductHit['matchType'];
      isPinned: boolean;
      isBuried: boolean;
    }> = [];

    for (const prod of collectionScoped) {
      const scored = this.scoreProductAgainstQuery(
        prod,
        rawQuery,
        baseTokens,
        expandedTerms,
        settings
      );
      if (!rawQuery || scored.score > 0) {
        queryMatched.push({ product: prod, ...scored });
      }
    }

    // 3. Build dynamic facets from query-matched pool
    const facets = this.buildFacets(
      queryMatched.map((item) => item.product),
      request.collectionHandle,
      request.filters,
      settings,
      filterDefs,
      valueGroups
    );

    // 4. Filter query-matched products by active facet selections
    const hits: ScoredProductHit[] = [];
    for (const item of queryMatched) {
      const evalRes = this.evaluateProductFilters(
        item.product,
        request.filters,
        settings,
        valueGroups
      );
      if (!evalRes.matches) continue;

      const prices = item.product.variants.map((v) => v.price);
      let adjustedScore = item.score;
      if (settings.demoteOutOfStockInSearch && !evalRes.inStockForFilter && !item.isPinned) {
        adjustedScore *= 0.05;
      }

      hits.push({
        product: item.product,
        score: Number(adjustedScore.toFixed(2)),
        matchedSku: item.matchedSku,
        matchType: item.matchType,
        isPinned: item.isPinned,
        isBuried: item.isBuried,
        inStockForActiveFilter: evalRes.inStockForFilter,
        matchingVariantsCount: evalRes.matchingVariants.length,
        minVariantPrice: Math.min(...prices),
        maxVariantPrice: Math.max(...prices),
      });
    }

    // 5. Sort hits
    const sort = request.sort ?? 'relevance';
    hits.sort((a, b) => {
      if (sort === 'relevance') {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        if (settings.demoteOutOfStockInSearch && a.inStockForActiveFilter !== b.inStockForActiveFilter) {
          return a.inStockForActiveFilter ? -1 : 1;
        }
        return b.score - a.score || b.product.salesCount - a.product.salesCount;
      }
      if (sort === 'best_selling') return b.product.salesCount - a.product.salesCount;
      if (sort === 'price_asc') return a.minVariantPrice - b.minVariantPrice;
      if (sort === 'price_desc') return b.minVariantPrice - a.minVariantPrice;
      if (sort === 'rating_desc') return b.product.rating - a.product.rating;
      return 0;
    });

    const page = Math.max(1, request.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, request.pageSize ?? 24));
    const pagedHits = hits.slice((page - 1) * pageSize, page * pageSize);

    return {
      hits: pagedHits,
      totalHits: hits.length,
      facets,
      redirectUrl,
      expandedTerms,
      correctedQuery,
      latencyMs: Number((performance.now() - start).toFixed(2)),
      engineProvider: this.providerName,
      appliedSettings: settings,
    };
  }

  async predictiveSearch(query: string): Promise<PredictiveSearchResponse> {
    const start = performance.now();
    const trimmed = query.trim();
    if (!trimmed) {
      return {
        products: [],
        collections: catalogRepo.getAllCollections().slice(0, 4),
        popularQueries: ['waterproof jacket', 'merino', 'vibram trail', 'x-pac backpack'],
        redirectUrl: null,
        expandedTerms: [],
        latencyMs: Number((performance.now() - start).toFixed(2)),
      };
    }

    const searchRes = await this.search({ query: trimmed, pageSize: 5 });
    const qLower = trimmed.toLowerCase();
    const matchingCollections = catalogRepo
      .getAllCollections()
      .filter(
        (c) =>
          c.title.toLowerCase().includes(qLower) ||
          c.description.toLowerCase().includes(qLower) ||
          searchRes.expandedTerms.some((t) => c.title.toLowerCase().includes(t))
      )
      .slice(0, 3);

    return {
      products: searchRes.hits.slice(0, 5),
      collections: matchingCollections,
      popularQueries: ['waterproof shell', 'merino wool', 'trail runner', 'titanium flask'].filter(
        (pq) => pq.includes(qLower) || qLower.length <= 3
      ),
      redirectUrl: searchRes.redirectUrl,
      expandedTerms: searchRes.expandedTerms,
      latencyMs: Number((performance.now() - start).toFixed(2)),
    };
  }
}
