import type { CreateTicketBuildCodePlanInput, TicketBuildCodePlan } from '../../model/ticket-build-code-plan';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Creates a code plan version in status planning.
 */
export const createTicketBuildCodePlan = async (
  client: CanonicalDataClient,
  input: CreateTicketBuildCodePlanInput,
): Promise<TicketBuildCodePlan> => invokeCanonicalDataOperation<TicketBuildCodePlan>(client, 'createTicketBuildCodePlan', [input]);
