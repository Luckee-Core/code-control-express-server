import { listDataModelChangeEditAiExchangesByAgentRunId } from '../../data/data-model-change-edit-ai-exchanges';
import { listDataModelChangeFixAiExchangesByAgentRunId } from '../../data/data-model-change-fix-ai-exchanges';
import type { DataModelChangeAiCall } from '../../model/data-model-change-ai-call';
import type { CanonicalDataClient } from '../canonical-data-client';

/** Every AI call of one model_change run (edit and fix prompts), oldest first, without bodies. */
export const processListChangeAiCalls = async (client: CanonicalDataClient, runId: string): Promise<DataModelChangeAiCall[]> => {
  const [edits, fixes] = await Promise.all([
    listDataModelChangeEditAiExchangesByAgentRunId(client, runId),
    listDataModelChangeFixAiExchangesByAgentRunId(client, runId),
  ]);
  const calls: DataModelChangeAiCall[] = [
    ...edits.map((call) => ({ ...call, kind: 'edit' as const })),
    ...fixes.map((call) => ({ ...call, kind: 'fix' as const })),
  ];
  return calls.sort((a, b) => a.created_at.localeCompare(b.created_at));
};
