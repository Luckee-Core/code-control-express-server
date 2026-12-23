import type { RecordCreateCodebaseProjectTypeAiExchangeInput } from '../../model/create-codebase-project-type-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Records one create-codebase project type AI call (request + response + exchange).
 */
export const recordCreateCodebaseProjectTypeAiExchange = async (
  client: CanonicalDataClient,
  input: RecordCreateCodebaseProjectTypeAiExchangeInput,
): Promise<{ exchange_id: string; request_id: string; response_id: string }> =>
  invokeCanonicalDataOperation<{ exchange_id: string; request_id: string; response_id: string }>(client, 'recordCreateCodebaseProjectTypeAiExchange', [input]);
