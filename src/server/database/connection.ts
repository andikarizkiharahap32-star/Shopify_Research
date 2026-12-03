import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) {
    return dbInstance;
  }

  const dbPath = env.databasePath;

  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  initializeSchema(db);
  dbInstance = db;
  return db;
}

export function runInTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE TRANSACTION;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS collections (
      handle TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      shopify_gid TEXT NOT NULL,
      handle TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      vendor TEXT NOT NULL,
      product_type TEXT NOT NULL,
      collections_json TEXT NOT NULL DEFAULT '[]',
      tags_json TEXT NOT NULL DEFAULT '[]',
      metafields_json TEXT NOT NULL DEFAULT '{}',
      image_url TEXT NOT NULL,
      rating REAL NOT NULL DEFAULT 4.5,
      review_count INTEGER NOT NULL DEFAULT 0,
      sales_count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS product_variants (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      shopify_variant_gid TEXT NOT NULL,
      sku TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      color TEXT NOT NULL,
      size TEXT NOT NULL,
      material TEXT NOT NULL,
      price REAL NOT NULL,
      compare_at_price REAL,
      inventory_quantity INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_variants_product_id ON product_variants(product_id);
    CREATE INDEX IF NOT EXISTS idx_variants_sku ON product_variants(sku);

    CREATE TABLE IF NOT EXISTS filter_definitions (
      id TEXT PRIMARY KEY,
      key TEXT UNIQUE NOT NULL,
      label TEXT NOT NULL,
      source_type TEXT NOT NULL,
      display_type TEXT NOT NULL,
      position INTEGER NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      collection_handles_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS filter_value_groups (
      id TEXT PRIMARY KEY,
      filter_key TEXT NOT NULL,
      group_label TEXT NOT NULL,
      swatch_hex TEXT,
      raw_values_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS merchandising_rules (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      queries_json TEXT NOT NULL DEFAULT '[]',
      pinned_product_ids_json TEXT NOT NULL DEFAULT '[]',
      buried_product_ids_json TEXT NOT NULL DEFAULT '[]',
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS synonym_groups (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      source_term TEXT,
      terms_json TEXT NOT NULL DEFAULT '[]',
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS search_redirects (
      id TEXT PRIMARY KEY,
      trigger_queries_json TEXT NOT NULL DEFAULT '[]',
      target_url TEXT NOT NULL,
      description TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS recommendation_rules (
      product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
      related_mode TEXT NOT NULL DEFAULT 'auto_and_manual',
      related_product_ids_json TEXT NOT NULL DEFAULT '[]',
      complementary_product_ids_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS store_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      settings_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS historical_orders (
      id TEXT PRIMARY KEY,
      order_total REAL NOT NULL,
      attributed_to_discovery INTEGER NOT NULL DEFAULT 0,
      product_ids_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS analytics_events (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      query TEXT,
      result_count INTEGER,
      product_id TEXT,
      filter_key TEXT,
      filter_value TEXT,
      revenue_amount REAL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_analytics_type ON analytics_events(event_type);
    CREATE INDEX IF NOT EXISTS idx_analytics_query ON analytics_events(query);

    CREATE TABLE IF NOT EXISTS webhook_logs (
      id TEXT PRIMARY KEY,
      topic TEXT NOT NULL,
      summary TEXT NOT NULL,
      verified_hmac INTEGER NOT NULL DEFAULT 1,
      processed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sync_metadata (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      last_synced_at TEXT NOT NULL
    );
  `);
}
