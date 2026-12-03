import type { Request, Response } from 'express';
import { sendHandlerError } from '../../../utils/http/send-handler-error';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { processDeleteRepo } from '../process-delete-repo';

/**
 * Handles DELETE /api/data/software-systems/:id/software-system-setup/repos/:repoId.
 * Removes the repo from Code Control only; the GitHub repo is not touched.
 */
export const deleteRepoHandler = async (req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;

  const projectId = typeof req.params.id === 'string' ? req.params.id : '';
  const repoId = typeof req.params.repoId === 'string' ? req.params.repoId : '';
  if (!projectId || !repoId) {
    res.status(400).json({ success: false, error: 'project id and repo id are required' });
    return;
  }

  console.log('📥 DELETE software-system-setup/repos/:repoId', { projectId, repoId });
  try {
    const deleted = await processDeleteRepo(client, { projectId, repoId });
    if (!deleted) {
      res.status(404).json({ success: false, error: 'Repo not found in this project' });
      return;
    }
    res.status(200).json({ success: true, data: { id: repoId } });
  } catch (error) {
    sendHandlerError(res, 'Error in DELETE software-system-setup/repos/:repoId', error);
  }
};
