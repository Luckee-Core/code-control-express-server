import type { Request, Response } from 'express';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { processStartDataModelChange } from '../process-start-data-model-change';
import { sendChangeError } from './send-change-error';

/** Handles POST /api/data/data-model-changes/start { proposal_id, confirm_drops }: one model change run per repo. */
export const postStartDataModelChangeHandler = async (req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;
  const body = (req.body ?? {}) as { proposal_id?: unknown; confirm_drops?: unknown };
  const proposalId = typeof body.proposal_id === 'string' ? body.proposal_id.trim() : '';
  if (!proposalId) {
    res.status(400).json({ success: false, error: 'proposal_id is required' });
    return;
  }
  console.log('📥 POST /api/data/data-model-changes/start', { proposalId, confirmDrops: body.confirm_drops === true });
  try {
    const view = await processStartDataModelChange(client, { proposalId, confirmDrops: body.confirm_drops === true });
    res.status(202).json({ success: true, data: view });
  } catch (error) {
    sendChangeError(res, 'Error in POST /api/data/data-model-changes/start', error);
  }
};
