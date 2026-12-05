import type { TicketBuildCodePlan, UpdateTicketBuildCodePlanInput } from '../../model/ticket-build-code-plan';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Updates a code plan; null when not found.
 */
export const updateTicketBuildCodePlan = async (
  client: CanonicalDataClient,
  id: string,
  input: UpdateTicketBuildCodePlanInput,
): Promise<TicketBuildCodePlan | null> => invokeCanonicalDataOperation<TicketBuildCodePlan | null>(client, 'updateTicketBuildCodePlan', [id, input]);
