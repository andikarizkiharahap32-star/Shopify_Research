import { env } from '../config/env.js';
import { EmbeddedHybridSearchEngine } from './embeddedHybridEngine.js';
import { TypesenseSearchAdapter } from './typesenseAdapter.js';
import type { ISearchEngine } from './contracts.js';

let activeSearchEngine: ISearchEngine | null = null;

export function getSearchEngine(): ISearchEngine {
  if (activeSearchEngine) return activeSearchEngine;

  if (env.typesenseHost && env.typesenseApiKey) {
    activeSearchEngine = new TypesenseSearchAdapter(
      env.typesenseHost,
      env.typesensePort,
      env.typesenseProtocol,
      env.typesenseApiKey
    );
  } else {
    activeSearchEngine = new EmbeddedHybridSearchEngine();
  }
  return activeSearchEngine;
}

export type { ISearchEngine };
