import type { RecordTicketBuildCodePlanReviseAiExchangeInput } from '../../model/ticket-build-code-plan-revise-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Records one revise-plan AI call (request + response + exchange).
 */
export const recordTicketBuildCodePlanReviseAiExchange = async (
  client: CanonicalDataClient,
  input: RecordTicketBuildCodePlanReviseAiExchangeInput,
): Promise<{ exchange_id: string; request_id: string; response_id: string }> => invokeCanonicalDataOperation<{ exchange_id: string; request_id: string; response_id: string }>(client, 'recordTicketBuildCodePlanReviseAiExchange', [input]);
