import type { Request, Response } from 'express';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { processGetChangeAiCallDetail } from '../process-get-change-ai-call-detail';
import { sendChangeError } from './send-change-error';

/** Handles GET /api/data/data-model-changes/runs/:runId/ai-calls/:kind/:exchangeId: one AI call with its bodies. */
export const getChangeAiCallDetailHandler = async (req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;
  const kind = req.params.kind;
  if (kind !== 'edit' && kind !== 'fix') {
    res.status(400).json({ success: false, error: 'kind must be edit or fix' });
    return;
  }
  try {
    const data = await processGetChangeAiCallDetail(client, {
      runId: String(req.params.runId),
      kind,
      exchangeId: String(req.params.exchangeId),
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    sendChangeError(res, 'Error in GET /api/data/data-model-changes/runs/:runId/ai-calls/:kind/:exchangeId', error);
  }
};
