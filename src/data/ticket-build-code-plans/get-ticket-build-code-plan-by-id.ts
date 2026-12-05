import type { TicketBuildCodePlan } from '../../model/ticket-build-code-plan';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Reads one code plan; null when not found.
 */
export const getTicketBuildCodePlanById = async (
  client: CanonicalDataClient,
  id: string,
): Promise<TicketBuildCodePlan | null> => invokeCanonicalDataOperation<TicketBuildCodePlan | null>(client, 'getTicketBuildCodePlanById', [id]);
