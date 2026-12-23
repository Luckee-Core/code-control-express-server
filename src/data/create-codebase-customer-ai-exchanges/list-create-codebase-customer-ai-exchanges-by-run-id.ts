import type { CreateCodebaseCustomerAiExchangeSummary } from '../../model/create-codebase-customer-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Lists the create-codebase customer AI calls of one run, oldest first (no bodies).
 */
export const listCreateCodebaseCustomerAiExchangesByRunId = async (
  client: CanonicalDataClient,
  runId: string,
): Promise<CreateCodebaseCustomerAiExchangeSummary[]> =>
  invokeCanonicalDataOperation<CreateCodebaseCustomerAiExchangeSummary[]>(client, 'listCreateCodebaseCustomerAiExchangesByRunId', [runId]);
