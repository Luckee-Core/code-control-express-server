import type { Response } from 'express';
import { sendProposalError } from '../../data-model-proposals/routes/send-proposal-error';
import { ChangeRequestError } from '../change-request-error';

/** Sends a ChangeRequestError / ProposalRequestError with its status, anything else as 500. */
export const sendChangeError = (res: Response, label: string, error: unknown): void => {
  if (error instanceof ChangeRequestError) {
    console.warn(`⚠️ ${label}: ${error.message}`);
    res.status(error.status).json({ success: false, error: error.message });
    return;
  }
  sendProposalError(res, label, error);
};
