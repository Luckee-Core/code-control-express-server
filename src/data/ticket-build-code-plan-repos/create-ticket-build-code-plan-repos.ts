import type { CreateTicketBuildCodePlanRepoInput, TicketBuildCodePlanRepo } from '../../model/ticket-build-code-plan-repo';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Creates the per-repo file plans of a code plan; returns them by position.
 */
export const createTicketBuildCodePlanRepos = async (
  client: CanonicalDataClient,
  inputs: CreateTicketBuildCodePlanRepoInput[],
): Promise<TicketBuildCodePlanRepo[]> => invokeCanonicalDataOperation<TicketBuildCodePlanRepo[]>(client, 'createTicketBuildCodePlanRepos', [inputs]);
