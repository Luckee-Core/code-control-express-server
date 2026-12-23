import type { RecordCreateCodebaseProjectAiExchangeInput } from '../../model/create-codebase-project-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Records one create-codebase project AI call (request + response + exchange).
 */
export const recordCreateCodebaseProjectAiExchange = async (
  client: CanonicalDataClient,
  input: RecordCreateCodebaseProjectAiExchangeInput,
): Promise<{ exchange_id: string; request_id: string; response_id: string }> =>
  invokeCanonicalDataOperation<{ exchange_id: string; request_id: string; response_id: string }>(client, 'recordCreateCodebaseProjectAiExchange', [input]);
