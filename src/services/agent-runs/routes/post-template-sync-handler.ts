import type { Request, Response } from 'express';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { invalidateConventionsManagerCatalog } from '../../conventions-manager-client';
import { runTemplateSyncSweep } from '../start-template-sync-poller';
import { sendAgentError } from './send-agent-error';

/**
 * Handles POST /api/data/agent-runs/template-sync: refreshes the convention catalog and runs one
 * propagation sweep now (instead of waiting for the poller) after editing in Conventions Manager.
 */
export const postTemplateSyncHandler = async (_req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;
  try {
    invalidateConventionsManagerCatalog();
    res.status(200).json({ success: true, data: { template_drafts: await runTemplateSyncSweep() } });
  } catch (error) {
    sendAgentError(res, 'Error in POST /api/data/agent-runs/template-sync', error);
  }
};
