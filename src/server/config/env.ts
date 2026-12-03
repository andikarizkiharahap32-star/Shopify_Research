import path from 'node:path';

export const env = {
  get port(): number {
    return Number(process.env.PORT ?? 3001);
  },
  get nodeEnv(): string {
    return process.env.NODE_ENV ?? 'development';
  },
  get databasePath(): string {
    return process.env.DATABASE_PATH
      ? path.resolve(process.cwd(), process.env.DATABASE_PATH)
      : path.resolve(process.cwd(), 'data', 'meridian.sqlite');
  },
  get emisellApiBaseUrl(): string {
    return (process.env.EMISELL_API_BASE_URL || 'https://api.emisell.dev').replace(/\/+$/, '');
  },
  get emisellAccessToken(): string | undefined {
    return process.env.EMISELL_ACCESS_TOKEN || undefined;
  },
  get emisellGrantedScopes(): string[] {
    const raw =
      process.env.EMISELL_GRANTED_SCOPES ??
      'read_catalogs,read_collections,read_inventory,read_orders,read_products';
    return Array.from(
      new Set(
        raw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      )
    ).sort();
  },
  get tunnelPublicUrl(): string | undefined {
    return process.env.TUNNEL_PUBLIC_URL || undefined;
  },
  get typesenseHost(): string | undefined {
    return process.env.TYPESENSE_HOST;
  },
  get typesensePort(): number {
    return Number(process.env.TYPESENSE_PORT ?? 8108);
  },
  get typesenseProtocol(): string {
    return process.env.TYPESENSE_PROTOCOL ?? 'http';
  },
  get typesenseApiKey(): string | undefined {
    return process.env.TYPESENSE_API_KEY;
  },
  get shopifyShopDomain(): string {
    return process.env.SHOPIFY_SHOP_DOMAIN || 'atelier-meridian.myshopify.com';
  },
  get shopifyAdminToken(): string | undefined {
    return process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
  },
  get shopifyWebhookSecret(): string {
    return process.env.SHOPIFY_WEBHOOK_SECRET || 'meridian_webhook_secret_dev';
  },
};
