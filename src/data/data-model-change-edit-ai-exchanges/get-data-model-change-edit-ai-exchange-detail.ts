import type { DataModelChangeEditAiExchangeDetail } from '../../model/data-model-change-edit-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Reads one model_change edit pass AI call with its prompt and response bodies; null when not found.
 */
export const getDataModelChangeEditAiExchangeDetail = async (
  client: CanonicalDataClient,
  exchangeId: string,
): Promise<DataModelChangeEditAiExchangeDetail | null> => invokeCanonicalDataOperation<DataModelChangeEditAiExchangeDetail | null>(client, 'getDataModelChangeEditAiExchangeDetail', [exchangeId]);
