export type DataModelChangeEditAiResponseStatus = 'ok' | 'error';

/** Input for recordDataModelChangeEditAiExchange: the model_change edit pass prompt's request + response + exchange in one transaction. */
export type RecordDataModelChangeEditAiExchangeInput = {
  agent_run_id: string;
  /** Which batch of impact files (0-based). */
  batch_index: number;
  model: string;
  max_tokens: number;
  system_prompt: string;
  user_message: string;
  output_schema: Record<string, unknown>;
  status: DataModelChangeEditAiResponseStatus;
  raw_text: string;
  parsed: unknown;
  stop_reason: string | null;
  served_by_model: string;
  input_tokens: number;
  output_tokens: number;
  duration_ms: number;
  error: string | null;
};

/** One model_change edit pass AI call, without the prompt and response bodies (list view). */
export type DataModelChangeEditAiExchangeSummary = {
  exchange_id: string;
  agent_run_id: string;
  request_id: string;
  response_id: string;
  /** Which batch of impact files (0-based). */
  batch_index: number;
  model: string;
  max_tokens: number;
  served_by_model: string;
  status: DataModelChangeEditAiResponseStatus;
  stop_reason: string | null;
  input_tokens: number;
  output_tokens: number;
  duration_ms: number;
  error: string | null;
  created_at: string;
};

/** One model_change edit pass AI call with its prompt and response bodies. */
export type DataModelChangeEditAiExchangeDetail = DataModelChangeEditAiExchangeSummary & {
  system_prompt: string;
  user_message: string;
  output_schema: Record<string, unknown>;
  raw_text: string;
  parsed: unknown;
};
