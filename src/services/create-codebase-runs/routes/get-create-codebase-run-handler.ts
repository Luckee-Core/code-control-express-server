import type { Request, Response } from 'express';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { processGetCreateCodebaseRun } from '../process-get-create-codebase-run';
import { readUuidParam } from './read-run-id';
import { sendCreateCodebaseError } from './send-create-codebase-error';

/**
 * Handles GET /api/data/create-codebase-runs/:id: the run as the from-update response body (poll while running).
 */
export const getCreateCodebaseRunHandler = async (req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;
  try {
    const runId = readUuidParam(req, 'id');
    console.log('📥 GET /api/data/create-codebase-runs/:id', { runId });
    const data = await processGetCreateCodebaseRun(client, runId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    sendCreateCodebaseError(res, 'Error in GET /api/data/create-codebase-runs/:id', error);
  }
};
