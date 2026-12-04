import type { NextFunction, Request, Response } from 'express';
import { isConventionsManagerSource, readConventionsManagerWebUrl } from '../../conventions-manager-client';

/**
 * Guard on the convention write routes (ADR 013). With CONVENTIONS_SOURCE=conventions-manager it
 * answers 410 Gone: conventions are edited in Conventions Manager. In local mode it passes through.
 */
export const rejectConventionWriteHandler = (req: Request, res: Response, next: NextFunction): void => {
  if (!isConventionsManagerSource()) {
    next();
    return;
  }
  console.log('📥 [conventions.rejectConventionWriteHandler] write refused (read-only)', { method: req.method, path: req.originalUrl });
  res.status(410).json({
    success: false,
    error: 'Conventions are edited in Conventions Manager; code-control reads them and no longer changes them here.',
    edit_url: readConventionsManagerWebUrl(),
  });
};
