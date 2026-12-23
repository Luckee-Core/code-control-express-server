import type { Request, Response } from 'express';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { sendProposalError } from '../../data-model-proposals/routes/send-proposal-error';
import { processCreateTemplateUpdate } from '../process-create-template-update';

/**
 * Handles POST /api/data/template-updates { software_system_repo_id }: opens the repo's template
 * update PR (never merged by Code Control).
 */
export const postTemplateUpdateHandler = async (req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;
  const body = (req.body ?? {}) as { software_system_repo_id?: unknown };
  const repoId = typeof body.software_system_repo_id === 'string' ? body.software_system_repo_id.trim() : '';
  if (!repoId) {
    res.status(400).json({ success: false, error: 'software_system_repo_id is required' });
    return;
  }
  console.log('📥 POST /api/data/template-updates', { repoId });
  try {
    const result = await processCreateTemplateUpdate(client, { repoId });
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    sendProposalError(res, 'Error in POST /api/data/template-updates', error);
  }
};
