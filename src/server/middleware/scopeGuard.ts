import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';

export const EMISELL_REQUIRED_SCOPES = [
  'read_catalogs',
  'read_collections',
  'read_inventory',
  'read_orders',
  'read_products',
] as const;

export type EmisellScope = (typeof EMISELL_REQUIRED_SCOPES)[number];

export function hasGrantedScopes(required: EmisellScope[]): {
  ok: boolean;
  missing: EmisellScope[];
  granted: string[];
} {
  const granted = env.emisellGrantedScopes;
  const missing = required.filter((s) => !granted.includes(s));
  return { ok: missing.length === 0, missing, granted };
}

/**
 * Enforces Emisell Apps Platform scope validation on the backend
 * (UI visibility alone never grants API access).
 */
export function requireEmisellScopes(...required: EmisellScope[]) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const check = hasGrantedScopes(required);
    if (!check.ok) {
      res.status(403).json({
        code: 'MISSING_REQUIRED_SCOPES',
        error: `Installation is missing required Emisell scope(s): ${check.missing.join(', ')}`,
        missingScopes: check.missing,
        grantedScopes: check.granted,
      });
      return;
    }
    next();
  };
}
