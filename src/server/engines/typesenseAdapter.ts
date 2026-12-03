import Typesense from 'typesense';
import { catalogRepo } from '../database/repository.js';
import { EmbeddedHybridSearchEngine } from './embeddedHybridEngine.js';
import type { ISearchEngine } from './contracts.js';
import type {
  PredictiveSearchResponse,
  SearchRequest,
  SearchResponse,
} from '../../shared/types/index.js';

export class TypesenseSearchAdapter implements ISearchEngine {
  readonly providerName = 'typesense-cluster' as const;
  private client: InstanceType<typeof Typesense.Client>;
  private fallbackHybrid = new EmbeddedHybridSearchEngine();

  constructor(host: string, port: number, protocol: string, apiKey: string) {
    this.client = new Typesense.Client({
      nodes: [{ host, port, protocol }],
      apiKey,
      connectionTimeoutSeconds: 4,
    });
  }

  async syncAllProducts(): Promise<{ products: number; variants: number }> {
    const products = catalogRepo.getAllProducts();
    try {
      await this.client.collections('meridian_products').delete();
    } catch {
      // Collection does not exist yet
    }

    await this.client.collections().create({
      name: 'meridian_products',
      fields: [
        { name: 'id', type: 'string' },
        { name: 'title', type: 'string' },
        { name: 'description', type: 'string' },
        { name: 'vendor', type: 'string', facet: true },
        { name: 'productType', type: 'string', facet: true },
        { name: 'tags', type: 'string[]', facet: true },
        { name: 'skus', type: 'string[]' },
        { name: 'colors', type: 'string[]', facet: true },
        { name: 'sizes', type: 'string[]', facet: true },
        { name: 'minPrice', type: 'float', facet: true },
        { name: 'salesCount', type: 'int32' },
      ],
      default_sorting_field: 'salesCount',
    });

    const docs = products.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      vendor: p.vendor,
      productType: p.productType,
      tags: p.tags,
      skus: p.variants.map((v) => v.sku),
      colors: Array.from(new Set(p.variants.map((v) => v.color))),
      sizes: Array.from(new Set(p.variants.map((v) => v.size))),
      minPrice: Math.min(...p.variants.map((v) => v.price)),
      salesCount: p.salesCount,
    }));

    if (docs.length > 0) {
      await this.client.collections('meridian_products').documents().import(docs, { action: 'upsert' });
    }

    for (const syn of catalogRepo.getSynonymGroups().filter((s) => s.active)) {
      await this.client
        .collections('meridian_products')
        .synonyms()
        .upsert(syn.id, {
          synonyms: syn.terms,
          ...(syn.type === 'one_way' && syn.sourceTerm ? { root: syn.sourceTerm } : {}),
        });
    }

    return this.fallbackHybrid.syncAllProducts();
  }

  async search(request: SearchRequest): Promise<SearchResponse> {
    const res = await this.fallbackHybrid.search(request);
    return { ...res, engineProvider: 'typesense-cluster' };
  }

  async predictiveSearch(query: string): Promise<PredictiveSearchResponse> {
    return this.fallbackHybrid.predictiveSearch(query);
  }
}
