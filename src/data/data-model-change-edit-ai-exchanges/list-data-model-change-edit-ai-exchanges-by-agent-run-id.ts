import type { DataModelChangeEditAiExchangeSummary } from '../../model/data-model-change-edit-ai-exchange';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Lists the model_change edit pass AI calls of one agent run, oldest first (no bodies).
 */
export const listDataModelChangeEditAiExchangesByAgentRunId = async (
  client: CanonicalDataClient,
  agentRunId: string,
): Promise<DataModelChangeEditAiExchangeSummary[]> => invokeCanonicalDataOperation<DataModelChangeEditAiExchangeSummary[]>(client, 'listDataModelChangeEditAiExchangesByAgentRunId', [agentRunId]);
