import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { performance } from 'node:perf_hooks';

export interface ErrorLogEntry {
  id: string;
  timestamp: string;
  method: string;
  path: string;
  status: number;
  code: string;
  message: string;
}

const errorLogBuffer: ErrorLogEntry[] = [];
const MAX_ERROR_LOGS = 50;

export function recordErrorLog(entry: Omit<ErrorLogEntry, 'id' | 'timestamp'>): void {
  errorLogBuffer.unshift({
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (errorLogBuffer.length > MAX_ERROR_LOGS) {
    errorLogBuffer.length = MAX_ERROR_LOGS;
  }
}

export function getErrorLogs(): ErrorLogEntry[] {
  return [...errorLogBuffer];
}

export function clearErrorLogs(): void {
  errorLogBuffer.length = 0;
}

export function responseTimingMiddleware(req: Request, res: Response, next: NextFunction): void {
  const start = performance.now();
  const originalEnd = res.end.bind(res);

  res.end = ((...args: Parameters<Response['end']>) => {
    if (!res.headersSent) {
      res.setHeader('X-Response-Time-Ms', (performance.now() - start).toFixed(2));
    }
    return originalEnd(...args);
  }) as Response['end'];

  res.on('finish', () => {
    if (res.statusCode >= 500 && !res.locals.__errorLogged) {
      recordErrorLog({
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        code: 'HTTP_ERROR',
        message: `Response finished with status ${res.statusCode}`,
      });
    }
  });

  next();
}

export function centralizedErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const message = err instanceof Error ? err.message : 'Internal server error';
  const status =
    typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
      ? err.status
      : 500;
  const code = status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR';

  res.locals.__errorLogged = true;
  recordErrorLog({
    method: req.method,
    path: req.originalUrl,
    status,
    code,
    message,
  });

  res.status(status).json({
    code,
    error: message,
  });
}
