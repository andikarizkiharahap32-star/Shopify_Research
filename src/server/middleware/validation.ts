import type { NextFunction, Request, Response } from 'express';

function sendValidationError(res: Response, message: string, fields?: Record<string, string>): void {
  res.status(400).json({
    code: 'VALIDATION_ERROR',
    error: message,
    ...(fields ? { fields } : {}),
  });
}

export function validateSynonymPayload(req: Request, res: Response, next: NextFunction): void {
  const { terms, sourceTerm } = req.body ?? {};
  if (!Array.isArray(terms)) {
    sendValidationError(res, 'Synonym terms must be an array of strings', {
      terms: 'Expected string[]',
    });
    return;
  }

  const cleaned = terms.map((t) => String(t).trim()).filter(Boolean);
  if (cleaned.length < 2) {
    sendValidationError(res, 'Enter a minimum of 2 synonym words', {
      terms: 'Minimum 2 words required',
    });
    return;
  }

  if (cleaned.some((t) => t.length > 50)) {
    sendValidationError(res, 'Each synonym word must be 50 characters or fewer', {
      terms: 'Max 50 characters per word',
    });
    return;
  }

  if (sourceTerm && String(sourceTerm).length > 50) {
    sendValidationError(res, 'Synonym group title must be 50 characters or fewer', {
      sourceTerm: 'Max 50 characters',
    });
    return;
  }

  next();
}

export function validateBoostPayload(req: Request, res: Response, next: NextFunction): void {
  const { queries, pinnedProductIds } = req.body ?? {};
  if (!Array.isArray(queries) || queries.filter((q) => String(q).trim()).length === 0) {
    sendValidationError(res, 'At least 1 search term is required for a product boost', {
      queries: 'Minimum 1 search term required',
    });
    return;
  }

  if (queries.some((q) => String(q).trim().length > 100)) {
    sendValidationError(res, 'Each search term must be 100 characters or fewer', {
      queries: 'Max 100 characters per term',
    });
    return;
  }

  if (!Array.isArray(pinnedProductIds) || pinnedProductIds.length === 0) {
    sendValidationError(res, 'A boosted product must be selected', {
      pinnedProductIds: 'Select at least 1 product',
    });
    return;
  }

  next();
}

export function validateRecommendationPayload(req: Request, res: Response, next: NextFunction): void {
  const { relatedMode, relatedProductIds, complementaryProductIds } = req.body ?? {};

  if (relatedMode && !['auto_and_manual', 'manual_only'].includes(relatedMode)) {
    sendValidationError(res, 'Invalid relatedMode value', {
      relatedMode: 'Must be auto_and_manual or manual_only',
    });
    return;
  }

  if (Array.isArray(relatedProductIds) && relatedProductIds.length > 10) {
    sendValidationError(res, 'Maximum of 10 manual related products allowed', {
      relatedProductIds: 'Max 10 items',
    });
    return;
  }

  if (Array.isArray(complementaryProductIds) && complementaryProductIds.length > 10) {
    sendValidationError(res, 'Maximum of 10 complementary products allowed', {
      complementaryProductIds: 'Max 10 items',
    });
    return;
  }

  next();
}

export function validateInventoryPayload(req: Request, res: Response, next: NextFunction): void {
  const qty = Number(req.body?.inventoryQuantity);
  if (!Number.isFinite(qty) || qty < 0 || !Number.isInteger(qty)) {
    sendValidationError(res, 'inventoryQuantity must be a non-negative integer', {
      inventoryQuantity: 'Expected integer >= 0',
    });
    return;
  }
  next();
}

export function validateProductImagePayload(req: Request, res: Response, next: NextFunction): void {
  const imageUrl = String(req.body?.imageUrl ?? '').trim();
  if (!imageUrl || !/^https?:\/\/.+/i.test(imageUrl)) {
    sendValidationError(res, 'imageUrl must be a valid HTTPS or HTTP CDN URL', {
      imageUrl: 'Expected https://... URL',
    });
    return;
  }
  next();
}

export function validateRedirectPayload(req: Request, res: Response, next: NextFunction): void {
  const { triggerQueries, targetUrl } = req.body ?? {};
  if (!Array.isArray(triggerQueries) || triggerQueries.filter((q) => String(q).trim()).length === 0) {
    sendValidationError(res, 'At least 1 trigger query is required for a redirect', {
      triggerQueries: 'Minimum 1 trigger query required',
    });
    return;
  }

  const cleanTarget = String(targetUrl ?? '').trim();
  if (!cleanTarget || (!cleanTarget.startsWith('/') && !/^https?:\/\/.+/i.test(cleanTarget))) {
    sendValidationError(res, 'targetUrl must be a relative path (/...) or an HTTP/HTTPS URL', {
      targetUrl: 'Expected /path or https://... URL',
    });
    return;
  }

  next();
}

export function validateFilterGroupPayload(req: Request, res: Response, next: NextFunction): void {
  const { filterKey, groupLabel, rawValues } = req.body ?? {};
  if (typeof filterKey !== 'string' || !filterKey.trim()) {
    sendValidationError(res, 'filterKey is required', {
      filterKey: 'Expected non-empty string',
    });
    return;
  }

  if (typeof groupLabel !== 'string' || !groupLabel.trim()) {
    sendValidationError(res, 'groupLabel is required', {
      groupLabel: 'Expected non-empty string',
    });
    return;
  }

  if (!Array.isArray(rawValues) || rawValues.filter((v) => String(v).trim()).length === 0) {
    sendValidationError(res, 'At least 1 raw value is required for a filter value group', {
      rawValues: 'Minimum 1 raw value required',
    });
    return;
  }

  next();
}
