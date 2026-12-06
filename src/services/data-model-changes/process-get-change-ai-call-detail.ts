import { getDataModelChangeEditAiExchangeDetail } from '../../data/data-model-change-edit-ai-exchanges';
import { getDataModelChangeFixAiExchangeDetail } from '../../data/data-model-change-fix-ai-exchanges';
import type { DataModelChangeAiCallDetail, DataModelChangeAiCallKind } from '../../model/data-model-change-ai-call';
import type { CanonicalDataClient } from '../canonical-data-client';
import { ChangeRequestError } from './change-request-error';

/** One AI call of a model_change run with its prompt and response bodies; 404 unless it belongs to the run. */
export const processGetChangeAiCallDetail = async (
  client: CanonicalDataClient,
  input: { runId: string; kind: DataModelChangeAiCallKind; exchangeId: string },
): Promise<DataModelChangeAiCallDetail> => {
  const detail: DataModelChangeAiCallDetail | null =
    input.kind === 'edit'
      ? await getDataModelChangeEditAiExchangeDetail(client, input.exchangeId).then((call) => (call ? { ...call, kind: 'edit' as const } : null))
      : await getDataModelChangeFixAiExchangeDetail(client, input.exchangeId).then((call) => (call ? { ...call, kind: 'fix' as const } : null));
  if (!detail || detail.agent_run_id !== input.runId) {
    throw new ChangeRequestError(404, 'AI call not found');
  }
  return detail;
};
