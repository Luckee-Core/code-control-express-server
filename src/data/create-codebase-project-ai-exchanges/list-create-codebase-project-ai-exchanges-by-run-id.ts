import type { CreateCodebaseProjectAiExchangeSummary } from '../../model/create-codebase-project-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Lists the create-codebase project AI calls of one run, oldest first (no bodies).
 */
export const listCreateCodebaseProjectAiExchangesByRunId = async (
  client: CanonicalDataClient,
  runId: string,
): Promise<CreateCodebaseProjectAiExchangeSummary[]> =>
  invokeCanonicalDataOperation<CreateCodebaseProjectAiExchangeSummary[]>(client, 'listCreateCodebaseProjectAiExchangesByRunId', [runId]);
