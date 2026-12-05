import { listTicketBuildCodePlanAiExchangesByCodePlanId } from '../../data/ticket-build-code-plan-ai-exchanges';
import { listTicketBuildCodePlanReviseAiExchangesByCodePlanId } from '../../data/ticket-build-code-plan-revise-ai-exchanges';
import type { TicketBuildCodePlanAiCall } from '../../model/ticket-build-code-plan-ai-call';
import type { CanonicalDataClient } from '../canonical-data-client';

/**
 * Lists the AI calls of one code plan from both prompts' tables (create and revise), each tagged with
 * its kind, oldest first. No bodies.
 */
export const processListCodePlanAiCalls = async (client: CanonicalDataClient, codePlanId: string): Promise<TicketBuildCodePlanAiCall[]> => {
  const [created, revised] = await Promise.all([
    listTicketBuildCodePlanAiExchangesByCodePlanId(client, codePlanId),
    listTicketBuildCodePlanReviseAiExchangesByCodePlanId(client, codePlanId),
  ]);
  return [
    ...created.map((call): TicketBuildCodePlanAiCall => ({ ...call, kind: 'create' })),
    ...revised.map((call): TicketBuildCodePlanAiCall => ({ ...call, kind: 'revise' })),
  ].sort((a, b) => a.created_at.localeCompare(b.created_at));
};
