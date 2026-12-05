import type { Request, Response } from 'express';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { processGetDataModelChange } from '../process-get-data-model-change';
import { sendChangeError } from './send-change-error';

/** Handles GET /api/data/data-model-changes?proposal_id=: the change since the delivered version and its PRs. */
export const getDataModelChangeHandler = async (req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;
  const proposalId = typeof req.query.proposal_id === 'string' ? req.query.proposal_id.trim() : '';
  if (!proposalId) {
    res.status(400).json({ success: false, error: 'proposal_id is required' });
    return;
  }
  try {
    res.status(200).json({ success: true, data: await processGetDataModelChange(client, proposalId) });
  } catch (error) {
    sendChangeError(res, 'Error in GET /api/data/data-model-changes', error);
  }
};
