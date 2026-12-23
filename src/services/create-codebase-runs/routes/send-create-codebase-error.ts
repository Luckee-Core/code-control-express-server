import type { Response } from 'express';
import { sendHandlerError } from '../../../utils/http/send-handler-error';
import { CreateCodebaseRequestError } from '../create-codebase-request-error';

/**
 * Sends a CreateCodebaseRequestError with its status, anything else as 500.
 */
export const sendCreateCodebaseError = (res: Response, label: string, error: unknown): void => {
  if (error instanceof CreateCodebaseRequestError) {
    console.warn(`⚠️ ${label}: ${error.message}`);
    res.status(error.status).json({ success: false, error: error.message });
    return;
  }
  sendHandlerError(res, label, error);
};
