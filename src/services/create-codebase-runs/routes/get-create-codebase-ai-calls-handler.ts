import type { Request, Response } from 'express';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { processListCreateCodebaseAiCalls } from '../process-list-create-codebase-ai-calls';
import { readUuidParam } from './read-run-id';
import { sendCreateCodebaseError } from './send-create-codebase-error';

/**
 * Handles GET /api/data/create-codebase-runs/:id/ai-calls: the run's customer, project and project type AI
 * calls (no bodies), oldest first.
 */
export const getCreateCodebaseAiCallsHandler = async (req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;
  try {
    const runId = readUuidParam(req, 'id');
    console.log('📥 GET /api/data/create-codebase-runs/:id/ai-calls', { runId });
    const data = await processListCreateCodebaseAiCalls(client, runId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    sendCreateCodebaseError(res, 'Error in GET /api/data/create-codebase-runs/:id/ai-calls', error);
  }
};
