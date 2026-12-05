import type { TicketBuildCodePlanReviseAiExchangeSummary } from '../../model/ticket-build-code-plan-revise-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Lists the revise-plan AI calls of one code plan, oldest first (no bodies).
 */
export const listTicketBuildCodePlanReviseAiExchangesByCodePlanId = async (
  client: CanonicalDataClient,
  codePlanId: string,
): Promise<TicketBuildCodePlanReviseAiExchangeSummary[]> => invokeCanonicalDataOperation<TicketBuildCodePlanReviseAiExchangeSummary[]>(client, 'listTicketBuildCodePlanReviseAiExchangesByCodePlanId', [codePlanId]);
