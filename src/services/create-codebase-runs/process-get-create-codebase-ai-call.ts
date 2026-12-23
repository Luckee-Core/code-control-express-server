import { getCreateCodebaseCustomerAiExchangeDetail } from '../../data/create-codebase-customer-ai-exchanges';
import { getCreateCodebaseProjectAiExchangeDetail } from '../../data/create-codebase-project-ai-exchanges';
import { getCreateCodebaseProjectTypeAiExchangeDetail } from '../../data/create-codebase-project-type-ai-exchanges';
import type { CreateCodebaseCustomerAiExchangeDetail } from '../../model/create-codebase-customer-ai-exchange';
import type { CanonicalDataClient } from '../canonical-data-client';
import { CreateCodebaseRequestError } from './create-codebase-request-error';
import type { CreateCodebaseAiCallKind } from './process-list-create-codebase-ai-calls';

const KINDS: readonly CreateCodebaseAiCallKind[] = ['customer', 'project', 'project_type'];

/**
 * GET /api/data/create-codebase-runs/:id/ai-calls/:kind/:exchangeId: one AI call with its prompt and response.
 * 400 for an unknown kind, 404 when the call is not one of this run's.
 */
export const processGetCreateCodebaseAiCall = async (
  client: CanonicalDataClient,
  input: { runId: string; kind: string; exchangeId: string },
): Promise<CreateCodebaseCustomerAiExchangeDetail & { kind: CreateCodebaseAiCallKind }> => {
  const kind = KINDS.find((candidate) => candidate === input.kind);
  if (!kind) throw new CreateCodebaseRequestError(400, `kind must be one of ${KINDS.join(', ')}`);
  const detail =
    kind === 'customer'
      ? await getCreateCodebaseCustomerAiExchangeDetail(client, input.exchangeId)
      : kind === 'project'
        ? await getCreateCodebaseProjectAiExchangeDetail(client, input.exchangeId)
        : await getCreateCodebaseProjectTypeAiExchangeDetail(client, input.exchangeId);
  if (!detail || detail.create_codebase_run_id !== input.runId) {
    throw new CreateCodebaseRequestError(404, 'AI call not found');
  }
  return { ...detail, kind };
};
