import type { NextFunction, Request, Response } from 'express';

/**
 * Logs every request when it finishes: method, path, status and duration. 4xx/5xx log as warnings so a
 * failing call (e.g. a 404 from a route that isn't mounted) is visible in the server output. Successful
 * health probes are skipped.
 */
export const logRequests = (req: Request, res: Response, next: NextFunction): void => {
  const startedAt = Date.now();
  res.on('finish', () => {
    const line = `${req.method} ${req.originalUrl} → ${res.statusCode} (${Date.now() - startedAt}ms)`;
    if (res.statusCode >= 500) console.error(`❌ [http] ${line}`);
    else if (res.statusCode >= 400) console.warn(`⚠️ [http] ${line}`);
    else if (req.path !== '/' && !req.path.startsWith('/api/health')) console.log(`📥 [http] ${line}`);
  });
  next();
};
