import type { TicketBuildCodePlanAiExchangeSummary } from '../../model/ticket-build-code-plan-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Lists the create-plan AI calls of one code plan, oldest first (no bodies).
 */
export const listTicketBuildCodePlanAiExchangesByCodePlanId = async (
  client: CanonicalDataClient,
  codePlanId: string,
): Promise<TicketBuildCodePlanAiExchangeSummary[]> => invokeCanonicalDataOperation<TicketBuildCodePlanAiExchangeSummary[]>(client, 'listTicketBuildCodePlanAiExchangesByCodePlanId', [codePlanId]);
