import { listCreateCodebaseCustomerAiExchangesByRunId } from '../../data/create-codebase-customer-ai-exchanges';
import { listCreateCodebaseProjectAiExchangesByRunId } from '../../data/create-codebase-project-ai-exchanges';
import { listCreateCodebaseProjectTypeAiExchangesByRunId } from '../../data/create-codebase-project-type-ai-exchanges';
import { getCreateCodebaseRunById } from '../../data/create-codebase-runs';
import type { CreateCodebaseCustomerAiExchangeSummary } from '../../model/create-codebase-customer-ai-exchange';
import type { CanonicalDataClient } from '../canonical-data-client';
import { CreateCodebaseRequestError } from './create-codebase-request-error';

/** Which prompt made a call (each has its own tables). */
export type CreateCodebaseAiCallKind = 'customer' | 'project' | 'project_type';

export type CreateCodebaseAiCall = CreateCodebaseCustomerAiExchangeSummary & { kind: CreateCodebaseAiCallKind };

/** GET /api/data/create-codebase-runs/:id/ai-calls: the run's AI calls from all three trios, oldest first. */
export const processListCreateCodebaseAiCalls = async (
  client: CanonicalDataClient,
  runId: string,
): Promise<CreateCodebaseAiCall[]> => {
  const run = await getCreateCodebaseRunById(client, runId);
  if (!run) throw new CreateCodebaseRequestError(404, 'Create codebase run not found');
  const [customer, project, projectType] = await Promise.all([
    listCreateCodebaseCustomerAiExchangesByRunId(client, runId),
    listCreateCodebaseProjectAiExchangesByRunId(client, runId),
    listCreateCodebaseProjectTypeAiExchangesByRunId(client, runId),
  ]);
  return [
    ...customer.map((call) => ({ ...call, kind: 'customer' as const })),
    ...project.map((call) => ({ ...call, kind: 'project' as const })),
    ...projectType.map((call) => ({ ...call, kind: 'project_type' as const })),
  ].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
};
