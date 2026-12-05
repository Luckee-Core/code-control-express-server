import type { Request, Response } from 'express';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { sendHandlerError } from '../../../utils/http/send-handler-error';
import { processListCodePlanRepos } from '../process-list-code-plan-repos';

/**
 * Handles GET /api/data/ticket-build-code-plans/:id/repos (per-repo file plans by position).
 */
export const getCodePlanReposHandler = async (req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;
  try {
    const data = await processListCodePlanRepos(client, String(req.params.id));
    res.status(200).json({ success: true, data });
  } catch (error) {
    sendHandlerError(res, 'Error in GET /api/data/ticket-build-code-plans/:id/repos', error);
  }
};
