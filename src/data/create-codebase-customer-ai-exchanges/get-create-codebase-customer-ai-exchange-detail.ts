import type { CreateCodebaseCustomerAiExchangeDetail } from '../../model/create-codebase-customer-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Reads one create-codebase customer AI call with its prompt and response bodies; null when not found.
 */
export const getCreateCodebaseCustomerAiExchangeDetail = async (
  client: CanonicalDataClient,
  exchangeId: string,
): Promise<CreateCodebaseCustomerAiExchangeDetail | null> =>
  invokeCanonicalDataOperation<CreateCodebaseCustomerAiExchangeDetail | null>(client, 'getCreateCodebaseCustomerAiExchangeDetail', [exchangeId]);
