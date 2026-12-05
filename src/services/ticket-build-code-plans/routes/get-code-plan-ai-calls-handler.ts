import type { Request, Response } from 'express';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { sendHandlerError } from '../../../utils/http/send-handler-error';
import { processListCodePlanAiCalls } from '../process-list-code-plan-ai-calls';

/**
 * Handles GET /api/data/ticket-build-code-plans/:id/ai-calls (create and revise calls, no bodies).
 */
export const getCodePlanAiCallsHandler = async (req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;
  try {
    const data = await processListCodePlanAiCalls(client, String(req.params.id));
    res.status(200).json({ success: true, data });
  } catch (error) {
    sendHandlerError(res, 'Error in GET /api/data/ticket-build-code-plans/:id/ai-calls', error);
  }
};
