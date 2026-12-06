import type { DataModelChangeFixAiExchangeSummary } from '../../model/data-model-change-fix-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Lists the model_change fix pass AI calls of one agent run, oldest first (no bodies).
 */
export const listDataModelChangeFixAiExchangesByAgentRunId = async (
  client: CanonicalDataClient,
  agentRunId: string,
): Promise<DataModelChangeFixAiExchangeSummary[]> => invokeCanonicalDataOperation<DataModelChangeFixAiExchangeSummary[]>(client, 'listDataModelChangeFixAiExchangesByAgentRunId', [agentRunId]);
