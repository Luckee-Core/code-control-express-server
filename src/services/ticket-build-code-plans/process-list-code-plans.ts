import { listTicketBuildCodePlansByBuildId } from '../../data/ticket-build-code-plans';
import type { TicketBuildCodePlan } from '../../model/ticket-build-code-plan';
import type { CanonicalDataClient } from '../canonical-data-client';

/** Lists a ticket build's code plan versions, newest first. */
export const processListCodePlans = async (client: CanonicalDataClient, ticketBuildId: string): Promise<TicketBuildCodePlan[]> =>
  listTicketBuildCodePlansByBuildId(client, ticketBuildId);
