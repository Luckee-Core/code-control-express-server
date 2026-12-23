import type { Request, Response } from 'express';
import { readRouteParam } from '../../../utils/http/read-route-param';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { processGetCreateCodebaseAiCall } from '../process-get-create-codebase-ai-call';
import { readUuidParam } from './read-run-id';
import { sendCreateCodebaseError } from './send-create-codebase-error';

/**
 * Handles GET /api/data/create-codebase-runs/:id/ai-calls/:kind/:exchangeId: one AI call with its prompt and
 * response (kind: customer, project or project_type).
 */
export const getCreateCodebaseAiCallHandler = async (req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;
  try {
    const runId = readUuidParam(req, 'id');
    const exchangeId = readUuidParam(req, 'exchangeId');
    const kind = readRouteParam(req, 'kind') ?? '';
    console.log('📥 GET /api/data/create-codebase-runs/:id/ai-calls/:kind/:exchangeId', { runId, kind, exchangeId });
    const data = await processGetCreateCodebaseAiCall(client, { runId, kind, exchangeId });
    res.status(200).json({ success: true, data });
  } catch (error) {
    sendCreateCodebaseError(res, 'Error in GET /api/data/create-codebase-runs/:id/ai-calls/:kind/:exchangeId', error);
  }
};
