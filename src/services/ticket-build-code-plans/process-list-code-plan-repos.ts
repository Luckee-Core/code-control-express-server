import { listTicketBuildCodePlanReposByCodePlanId } from '../../data/ticket-build-code-plan-repos';
import type { TicketBuildCodePlanRepo } from '../../model/ticket-build-code-plan-repo';
import type { CanonicalDataClient } from '../canonical-data-client';

/** Lists one code plan's per-repo file plans by position. */
export const processListCodePlanRepos = async (client: CanonicalDataClient, codePlanId: string): Promise<TicketBuildCodePlanRepo[]> =>
  listTicketBuildCodePlanReposByCodePlanId(client, codePlanId);
