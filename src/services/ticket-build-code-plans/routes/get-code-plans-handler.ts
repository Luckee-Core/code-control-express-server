import type { Request, Response } from 'express';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { sendHandlerError } from '../../../utils/http/send-handler-error';
import { processListCodePlans } from '../process-list-code-plans';

/**
 * Handles GET /api/data/ticket-build-code-plans?ticket_build_id= (newest version first).
 */
export const getCodePlansHandler = async (req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;
  const ticketBuildId = typeof req.query.ticket_build_id === 'string' ? req.query.ticket_build_id.trim() : '';
  if (!ticketBuildId) {
    res.status(400).json({ success: false, error: 'ticket_build_id is required' });
    return;
  }
  try {
    const data = await processListCodePlans(client, ticketBuildId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    sendHandlerError(res, 'Error in GET /api/data/ticket-build-code-plans', error);
  }
};
