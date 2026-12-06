import type { DataModelChangeFixAiExchangeDetail } from '../../model/data-model-change-fix-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Reads one model_change fix pass AI call with its prompt and response bodies; null when not found.
 */
export const getDataModelChangeFixAiExchangeDetail = async (
  client: CanonicalDataClient,
  exchangeId: string,
): Promise<DataModelChangeFixAiExchangeDetail | null> => invokeCanonicalDataOperation<DataModelChangeFixAiExchangeDetail | null>(client, 'getDataModelChangeFixAiExchangeDetail', [exchangeId]);
