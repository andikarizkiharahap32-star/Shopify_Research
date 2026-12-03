import type {
  PredictiveSearchResponse,
  SearchRequest,
  SearchResponse,
} from '../../shared/types/index.js';

export interface ISearchEngine {
  readonly providerName: 'embedded-hybrid' | 'typesense-cluster';
  syncAllProducts(): Promise<{ products: number; variants: number }>;
  search(request: SearchRequest): Promise<SearchResponse>;
  predictiveSearch(query: string): Promise<PredictiveSearchResponse>;
}
