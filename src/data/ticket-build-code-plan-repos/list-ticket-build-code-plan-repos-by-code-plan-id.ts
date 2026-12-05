import type { TicketBuildCodePlanRepo } from '../../model/ticket-build-code-plan-repo';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Lists the per-repo file plans of one code plan by position.
 */
export const listTicketBuildCodePlanReposByCodePlanId = async (
  client: CanonicalDataClient,
  codePlanId: string,
): Promise<TicketBuildCodePlanRepo[]> => invokeCanonicalDataOperation<TicketBuildCodePlanRepo[]>(client, 'listTicketBuildCodePlanReposByCodePlanId', [codePlanId]);
