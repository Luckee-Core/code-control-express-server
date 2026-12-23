import type { CreateCodebaseProjectTypeAiExchangeSummary } from '../../model/create-codebase-project-type-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Lists the create-codebase project type AI calls of one run, oldest first (no bodies).
 */
export const listCreateCodebaseProjectTypeAiExchangesByRunId = async (
  client: CanonicalDataClient,
  runId: string,
): Promise<CreateCodebaseProjectTypeAiExchangeSummary[]> =>
  invokeCanonicalDataOperation<CreateCodebaseProjectTypeAiExchangeSummary[]>(client, 'listCreateCodebaseProjectTypeAiExchangesByRunId', [runId]);
