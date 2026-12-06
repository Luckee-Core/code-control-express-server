import type { RecordDataModelChangeEditAiExchangeInput } from '../../model/data-model-change-edit-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Records one model_change edit pass AI call (request + response + exchange).
 */
export const recordDataModelChangeEditAiExchange = async (
  client: CanonicalDataClient,
  input: RecordDataModelChangeEditAiExchangeInput,
): Promise<{ exchange_id: string; request_id: string; response_id: string }> => invokeCanonicalDataOperation<{ exchange_id: string; request_id: string; response_id: string }>(client, 'recordDataModelChangeEditAiExchange', [input]);
