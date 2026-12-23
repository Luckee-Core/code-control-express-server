import type { CreateCodebaseProjectTypeAiExchangeDetail } from '../../model/create-codebase-project-type-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Reads one create-codebase project type AI call with its prompt and response bodies; null when not found.
 */
export const getCreateCodebaseProjectTypeAiExchangeDetail = async (
  client: CanonicalDataClient,
  exchangeId: string,
): Promise<CreateCodebaseProjectTypeAiExchangeDetail | null> =>
  invokeCanonicalDataOperation<CreateCodebaseProjectTypeAiExchangeDetail | null>(client, 'getCreateCodebaseProjectTypeAiExchangeDetail', [exchangeId]);
