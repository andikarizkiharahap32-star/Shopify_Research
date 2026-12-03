import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import {
  centralizedErrorHandler,
  responseTimingMiddleware,
} from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.routes.js';
import { webhookRouter } from './routes/webhook.routes.js';
import { storefrontRouter } from './routes/storefront.routes.js';
import { adminRouter } from './routes/admin.routes.js';

export function createApp(): express.Express {
  const app = express();
  app.use(cors());
  app.use(responseTimingMiddleware);

  // Mount raw-body HMAC webhook router BEFORE express.json()
  app.use('/api/webhooks', webhookRouter);

  app.use(express.json());
  app.use('/api/health', healthRouter);
  app.use('/api/storefront', storefrontRouter);
  app.use('/api/admin', adminRouter);

  // Serve built SPA in production
  const distPath = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.use(centralizedErrorHandler);
  return app;
}
