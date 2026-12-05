import type { Request, Response } from 'express';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { sendTicketBuildError } from '../../ticket-builds/routes/send-ticket-build-error';
import { processGetCodePlanAiCallDetail } from '../process-get-code-plan-ai-call-detail';

/**
 * Handles GET /api/data/ticket-build-code-plans/ai-calls/:kind/:exchangeId (one call with bodies;
 * kind is create or revise).
 */
export const getCodePlanAiCallDetailHandler = async (req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;
  const kind = req.params.kind;
  if (kind !== 'create' && kind !== 'revise') {
    res.status(400).json({ success: false, error: 'kind must be create or revise' });
    return;
  }
  try {
    const data = await processGetCodePlanAiCallDetail(client, kind, String(req.params.exchangeId));
    res.status(200).json({ success: true, data });
  } catch (error) {
    sendTicketBuildError(res, 'Error in GET /api/data/ticket-build-code-plans/ai-calls/:kind/:exchangeId', error);
  }
};
