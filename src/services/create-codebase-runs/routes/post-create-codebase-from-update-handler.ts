import type { Request, Response } from 'express';
import { requireDataClient } from '../../../utils/http/require-data-client';
import { getManagedAnthropicClient } from '../../ai';
import { isOpsTrackerGatewayConfigured } from '../../ops-tracker-client';
import { processCreateCodebaseFromUpdate } from '../process-create-codebase-from-update';
import type { CreateCodebaseResult } from '../types';
import { validateCreateCodebaseRequest } from '../validate-create-codebase-request';
import { sendCreateCodebaseError } from './send-create-codebase-error';

/** HTTP status for a run's result: 201 created now · 200 ended (or repeat) · 202 still running · 422 needs a customer · 502 failed. */
const statusFor = (result: CreateCodebaseResult, created: boolean): number => {
  switch (result.status) {
    case 'running':
      return 202;
    case 'needs_customer':
      return 422;
    case 'failed':
      return 502;
    case 'already_exists':
      return 200;
    default:
      return created ? 201 : 200;
  }
};

/**
 * Handles POST /api/data/create-codebase-runs/from-update
 * Body: `{ source, externalKey, text, sentAt?, timeZone? }` (express ADR 018). Runs customer → project →
 * project type → create software system → apply preset (GitHub repos under Luckee-Core) → data-model draft.
 * Idempotent on (source, externalKey). Answers within CREATE_CODEBASE_SYNC_WAIT_MS: 202 when stages are
 * still running (follow with GET /:id). 400 invalid body · 503 AI or CRM gateway not configured.
 */
export const postCreateCodebaseFromUpdateHandler = async (req: Request, res: Response): Promise<void> => {
  const client = requireDataClient(res);
  if (!client) return;
  console.log('📥 POST /api/data/create-codebase-runs/from-update');
  try {
    const input = validateCreateCodebaseRequest(req.body);
    const ai = getManagedAnthropicClient();
    if (!ai) {
      res.status(503).json({ success: false, error: 'AI service not configured (ANTHROPIC_API_KEY)' });
      return;
    }
    if (!isOpsTrackerGatewayConfigured()) {
      res.status(503).json({ success: false, error: 'My Ops Tracker CRM gateway not configured (MAIN_GATEWAY_URL, DISPATCHER_GATE_SECRET)' });
      return;
    }
    const { created, result } = await processCreateCodebaseFromUpdate(client, ai, input);
    const status = statusFor(result, created);
    console.log('📤 POST /api/data/create-codebase-runs/from-update', { status, runId: result.runId, runStatus: result.status });
    const ok = result.status !== 'failed' && result.status !== 'needs_customer';
    res.status(status).json({ success: ok, data: result, ...(ok ? {} : { error: result.message }) });
  } catch (error) {
    sendCreateCodebaseError(res, 'Error in POST /api/data/create-codebase-runs/from-update', error);
  }
};
