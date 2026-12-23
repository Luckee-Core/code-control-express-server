import type { CreateCodebaseProjectAiExchangeDetail } from '../../model/create-codebase-project-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Reads one create-codebase project AI call with its prompt and response bodies; null when not found.
 */
export const getCreateCodebaseProjectAiExchangeDetail = async (
  client: CanonicalDataClient,
  exchangeId: string,
): Promise<CreateCodebaseProjectAiExchangeDetail | null> =>
  invokeCanonicalDataOperation<CreateCodebaseProjectAiExchangeDetail | null>(client, 'getCreateCodebaseProjectAiExchangeDetail', [exchangeId]);
