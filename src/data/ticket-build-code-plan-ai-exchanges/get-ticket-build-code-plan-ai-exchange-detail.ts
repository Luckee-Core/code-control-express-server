import type { TicketBuildCodePlanAiExchangeDetail } from '../../model/ticket-build-code-plan-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Reads one create-plan AI call with its prompt and response bodies; null when not found.
 */
export const getTicketBuildCodePlanAiExchangeDetail = async (
  client: CanonicalDataClient,
  exchangeId: string,
): Promise<TicketBuildCodePlanAiExchangeDetail | null> => invokeCanonicalDataOperation<TicketBuildCodePlanAiExchangeDetail | null>(client, 'getTicketBuildCodePlanAiExchangeDetail', [exchangeId]);
