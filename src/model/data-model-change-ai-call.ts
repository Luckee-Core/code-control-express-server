import type { DataModelChangeEditAiExchangeDetail, DataModelChangeEditAiExchangeSummary } from './data-model-change-edit-ai-exchange';
import type { DataModelChangeFixAiExchangeDetail, DataModelChangeFixAiExchangeSummary } from './data-model-change-fix-ai-exchange';

/** Which prompt of the data model change agent made an AI call (each has its own tables; ADR 014). */
export type DataModelChangeAiCallKind = 'edit' | 'fix';

/** One AI call of a model_change run, from either trio, tagged with its prompt (list view). */
export type DataModelChangeAiCall =
  | (DataModelChangeEditAiExchangeSummary & { kind: 'edit' })
  | (DataModelChangeFixAiExchangeSummary & { kind: 'fix' });

/** One AI call of a model_change run with its prompt and response bodies. */
export type DataModelChangeAiCallDetail =
  | (DataModelChangeEditAiExchangeDetail & { kind: 'edit' })
  | (DataModelChangeFixAiExchangeDetail & { kind: 'fix' });
