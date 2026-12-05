import type { TicketBuildCodePlanReviseAiExchangeDetail } from '../../model/ticket-build-code-plan-revise-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Reads one revise-plan AI call with its prompt and response bodies; null when not found.
 */
export const getTicketBuildCodePlanReviseAiExchangeDetail = async (
  client: CanonicalDataClient,
  exchangeId: string,
): Promise<TicketBuildCodePlanReviseAiExchangeDetail | null> => invokeCanonicalDataOperation<TicketBuildCodePlanReviseAiExchangeDetail | null>(client, 'getTicketBuildCodePlanReviseAiExchangeDetail', [exchangeId]);
