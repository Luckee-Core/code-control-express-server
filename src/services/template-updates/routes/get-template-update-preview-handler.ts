import type { Request, Response } from 'express';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { sendProposalError } from '../../data-model-proposals/routes/send-proposal-error';
import { processPreviewTemplateUpdate } from '../process-preview-template-update';

/**
 * Handles GET /api/data/template-updates/preview?software_system_repo_id=
 */
export const getTemplateUpdatePreviewHandler = async (req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;
  const repoId = typeof req.query.software_system_repo_id === 'string' ? req.query.software_system_repo_id.trim() : '';
  if (!repoId) {
    res.status(400).json({ success: false, error: 'software_system_repo_id is required' });
    return;
  }
  console.log('📥 GET /api/data/template-updates/preview', { repoId });
  try {
    const { head: _head, ...preview } = await processPreviewTemplateUpdate(client, { repoId });
    res.status(200).json({ success: true, data: preview });
  } catch (error) {
    sendProposalError(res, 'Error in GET /api/data/template-updates/preview', error);
  }
};
