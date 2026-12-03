import 'dotenv/config';
import { env } from './config/env.js';
import { getDb } from './database/connection.js';
import { ensureSeeded } from './database/seed.js';
import { getSearchEngine } from './engines/index.js';
import { createApp } from './app.js';

const db = getDb();
ensureSeeded(db);

export const app = createApp();

export async function startServer(): Promise<void> {
  await getSearchEngine().syncAllProducts();
  app.listen(env.port, '127.0.0.1', () => {
    console.log(
      `[Meridian API] Listening on http://127.0.0.1:${env.port} (engine: ${getSearchEngine().providerName})`
    );
  });
}

if (env.nodeEnv !== 'test') {
  startServer();
}
