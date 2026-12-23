import type { RecordCreateCodebaseCustomerAiExchangeInput } from '../../model/create-codebase-customer-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Records one create-codebase customer AI call (request + response + exchange).
 */
export const recordCreateCodebaseCustomerAiExchange = async (
  client: CanonicalDataClient,
  input: RecordCreateCodebaseCustomerAiExchangeInput,
): Promise<{ exchange_id: string; request_id: string; response_id: string }> =>
  invokeCanonicalDataOperation<{ exchange_id: string; request_id: string; response_id: string }>(client, 'recordCreateCodebaseCustomerAiExchange', [input]);
