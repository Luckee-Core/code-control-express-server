import type { TicketBuildCodePlan } from '../../model/ticket-build-code-plan';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Lists a ticket build's code plan versions, newest first.
 */
export const listTicketBuildCodePlansByBuildId = async (
  client: CanonicalDataClient,
  ticketBuildId: string,
): Promise<TicketBuildCodePlan[]> => invokeCanonicalDataOperation<TicketBuildCodePlan[]>(client, 'listTicketBuildCodePlansByBuildId', [ticketBuildId]);
