import type { Request, Response } from 'express';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { processImportDataModelProposal } from '../process-import-data-model-proposal';
import { sendProposalError } from './send-proposal-error';

/**
 * Handles POST /api/data/data-model-proposals/import { software_system_id }.
 * Responds 201 with the approved imported version, its recorded deliveries and skipped migrations.
 */
export const postImportDataModelProposalHandler = async (req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;

  const body = (req.body ?? {}) as Record<string, unknown>;
  const softwareSystemId = typeof body.software_system_id === 'string' ? body.software_system_id.trim() : '';
  if (!softwareSystemId) {
    res.status(400).json({ success: false, error: 'software_system_id is required' });
    return;
  }

  console.log('📥 POST /api/data/data-model-proposals/import', { software_system_id: softwareSystemId });
  try {
    const data = await processImportDataModelProposal(client, { softwareSystemId });
    res.status(201).json({ success: true, data });
  } catch (error) {
    sendProposalError(res, 'Error in POST /api/data/data-model-proposals/import', error);
  }
};
