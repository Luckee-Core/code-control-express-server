import type { TicketBuildCodePlan } from '../../model/ticket-build-code-plan';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Reads the newest ready code plan of a ticket build; null when none is ready.
 */
export const getLatestReadyTicketBuildCodePlanByBuildId = async (
  client: CanonicalDataClient,
  ticketBuildId: string,
): Promise<TicketBuildCodePlan | null> => invokeCanonicalDataOperation<TicketBuildCodePlan | null>(client, 'getLatestReadyTicketBuildCodePlanByBuildId', [ticketBuildId]);
