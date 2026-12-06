import type { RecordDataModelChangeFixAiExchangeInput } from '../../model/data-model-change-fix-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Records one model_change fix pass AI call (request + response + exchange).
 */
export const recordDataModelChangeFixAiExchange = async (
  client: CanonicalDataClient,
  input: RecordDataModelChangeFixAiExchangeInput,
): Promise<{ exchange_id: string; request_id: string; response_id: string }> => invokeCanonicalDataOperation<{ exchange_id: string; request_id: string; response_id: string }>(client, 'recordDataModelChangeFixAiExchange', [input]);
