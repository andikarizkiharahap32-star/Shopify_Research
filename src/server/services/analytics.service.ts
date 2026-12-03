import crypto from 'node:crypto';
import { getDb } from '../database/connection.js';
import type { AnalyticsOverview } from '../../shared/types/index.js';

export class AnalyticsService {
  recordSearchQuery(query: string, resultCount: number): void {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed || trimmed.length < 2) return;
    const db = getDb();
    db.prepare(`
      INSERT INTO analytics_events (id, event_type, query, result_count, created_at)
      VALUES (?, 'search_query', ?, ?, ?)
    `).run(crypto.randomUUID(), trimmed, resultCount, new Date().toISOString());
  }

  recordSearchClick(query: string, productId: string): void {
    const db = getDb();
    db.prepare(`
      INSERT INTO analytics_events (id, event_type, query, product_id, created_at)
      VALUES (?, 'search_click', ?, ?, ?)
    `).run(crypto.randomUUID(), query.trim().toLowerCase() || '(browse)', productId, new Date().toISOString());
  }

  recordFilterApplied(filterKey: string, filterValue: string): void {
    const db = getDb();
    db.prepare(`
      INSERT INTO analytics_events (id, event_type, filter_key, filter_value, created_at)
      VALUES (?, 'filter_applied', ?, ?, ?)
    `).run(crypto.randomUUID(), filterKey, filterValue, new Date().toISOString());
  }

  recordRecommendationClick(productId: string): void {
    const db = getDb();
    db.prepare(`
      INSERT INTO analytics_events (id, event_type, product_id, created_at)
      VALUES (?, 'recommendation_click', ?, ?)
    `).run(crypto.randomUUID(), productId, new Date().toISOString());
  }

  recordAttributedOrder(productIds: string[], orderTotal: number): void {
    const db = getDb();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO historical_orders (id, order_total, attributed_to_discovery, product_ids_json, created_at)
      VALUES (?, ?, 1, ?, ?)
    `).run(`ord_${crypto.randomUUID().slice(0, 8)}`, orderTotal, JSON.stringify(productIds), now);
  }

  getOverview(): AnalyticsOverview {
    const db = getDb();

    const totalSearchesRow = db
      .prepare("SELECT COUNT(*) as cnt FROM analytics_events WHERE event_type = 'search_query'")
      .get() as { cnt: number };

    const zeroResultRow = db
      .prepare(
        "SELECT COUNT(*) as cnt FROM analytics_events WHERE event_type = 'search_query' AND result_count = 0"
      )
      .get() as { cnt: number };

    const searchClicksRow = db
      .prepare("SELECT COUNT(*) as cnt FROM analytics_events WHERE event_type = 'search_click'")
      .get() as { cnt: number };

    const recClicksRow = db
      .prepare("SELECT COUNT(*) as cnt FROM analytics_events WHERE event_type = 'recommendation_click'")
      .get() as { cnt: number };

    const ordersStats = db
      .prepare(`
        SELECT
          COUNT(*) as orderCount,
          COALESCE(SUM(order_total), 0) as revenue
        FROM historical_orders
        WHERE attributed_to_discovery = 1
      `)
      .get() as { orderCount: number; revenue: number };

    const topQueriesRows = db
      .prepare(`
        SELECT
          q.query as query,
          COUNT(*) as searches,
          ROUND(AVG(COALESCE(q.result_count, 0)), 1) as avgResults,
          (
            SELECT COUNT(*) FROM analytics_events c
            WHERE c.event_type = 'search_click' AND c.query = q.query
          ) as clicks
        FROM analytics_events q
        WHERE q.event_type = 'search_query' AND q.query IS NOT NULL AND COALESCE(q.result_count, 0) > 0
        GROUP BY q.query
        ORDER BY searches DESC
        LIMIT 8
      `)
      .all() as Array<{ query: string; searches: number; avgResults: number; clicks: number }>;

    const zeroQueriesRows = db
      .prepare(`
        SELECT
          query,
          COUNT(*) as searches,
          MAX(created_at) as lastSearchedAt
        FROM analytics_events
        WHERE event_type = 'search_query' AND result_count = 0 AND query IS NOT NULL
        GROUP BY query
        ORDER BY searches DESC
        LIMIT 8
      `)
      .all() as Array<{ query: string; searches: number; lastSearchedAt: string }>;

    const topFilterRows = db
      .prepare(`
        SELECT
          filter_key as filterKey,
          filter_value as filterValue,
          COUNT(*) as usageCount
        FROM analytics_events
        WHERE event_type = 'filter_applied' AND filter_key IS NOT NULL
        GROUP BY filter_key, filter_value
        ORDER BY usageCount DESC
        LIMIT 8
      `)
      .all() as Array<{ filterKey: string; filterValue: string; usageCount: number }>;

    const totalSearches = Number(totalSearchesRow.cnt);
    const zeroResultSearches = Number(zeroResultRow.cnt);
    const searchClicks = Number(searchClicksRow.cnt);
    const attributedOrders = Number(ordersStats.orderCount);
    const attributedRevenue = Number(ordersStats.revenue);

    return {
      totalSearches,
      searchCtr: totalSearches > 0 ? Number(((searchClicks / totalSearches) * 100).toFixed(1)) : 0,
      zeroResultSearches,
      zeroResultRate:
        totalSearches > 0 ? Number(((zeroResultSearches / totalSearches) * 100).toFixed(1)) : 0,
      recommendationClicks: Number(recClicksRow.cnt),
      attributedRevenue,
      attributedOrders,
      averageOrderValue:
        attributedOrders > 0 ? Number((attributedRevenue / attributedOrders).toFixed(2)) : 0,
      topQueries: topQueriesRows.map((r) => ({
        query: r.query,
        searches: Number(r.searches),
        clicks: Number(r.clicks),
        ctr: r.searches > 0 ? Math.min(100, Number(((r.clicks / r.searches) * 100).toFixed(1))) : 0,
        avgResults: Number(r.avgResults),
      })),
      zeroResultQueries: zeroQueriesRows.map((z) => ({
        query: z.query,
        searches: Number(z.searches),
        lastSearchedAt: z.lastSearchedAt,
      })),
      topFilters: topFilterRows.map((f) => ({
        filterKey: f.filterKey,
        filterValue: f.filterValue,
        usageCount: Number(f.usageCount),
      })),
    };
  }
}

export const analyticsService = new AnalyticsService();
