import type { Request, Response } from 'express';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { processListChangeAiCalls } from '../process-list-change-ai-calls';
import { sendChangeError } from './send-change-error';

/** Handles GET /api/data/data-model-changes/runs/:runId/ai-calls: a model_change run's edit and fix AI calls. */
export const getChangeAiCallsHandler = async (req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;
  try {
    res.status(200).json({ success: true, data: await processListChangeAiCalls(client, String(req.params.runId)) });
  } catch (error) {
    sendChangeError(res, 'Error in GET /api/data/data-model-changes/runs/:runId/ai-calls', error);
  }
};
