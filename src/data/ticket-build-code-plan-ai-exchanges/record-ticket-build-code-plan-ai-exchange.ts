import type { RecordTicketBuildCodePlanAiExchangeInput } from '../../model/ticket-build-code-plan-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Records one create-plan AI call (request + response + exchange).
 */
export const recordTicketBuildCodePlanAiExchange = async (
  client: CanonicalDataClient,
  input: RecordTicketBuildCodePlanAiExchangeInput,
): Promise<{ exchange_id: string; request_id: string; response_id: string }> => invokeCanonicalDataOperation<{ exchange_id: string; request_id: string; response_id: string }>(client, 'recordTicketBuildCodePlanAiExchange', [input]);
