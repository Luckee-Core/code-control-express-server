export type DataModelChangeFixAiResponseStatus = 'ok' | 'error';

/** Input for recordDataModelChangeFixAiExchange: the model_change fix pass prompt's request + response + exchange in one transaction. */
export type RecordDataModelChangeFixAiExchangeInput = {
  agent_run_id: string;
  /** Fix pass number (1-based). */
  fix_pass: number;
  /** Leftover findings sent to the pass. */
  leftover_count: number;
  model: string;
  max_tokens: number;
  system_prompt: string;
  user_message: string;
  output_schema: Record<string, unknown>;
  status: DataModelChangeFixAiResponseStatus;
  raw_text: string;
  parsed: unknown;
  stop_reason: string | null;
  served_by_model: string;
  input_tokens: number;
  output_tokens: number;
  duration_ms: number;
  error: string | null;
};

/** One model_change fix pass AI call, without the prompt and response bodies (list view). */
export type DataModelChangeFixAiExchangeSummary = {
  exchange_id: string;
  agent_run_id: string;
  request_id: string;
  response_id: string;
  /** Fix pass number (1-based). */
  fix_pass: number;
  /** Leftover findings sent to the pass. */
  leftover_count: number;
  model: string;
  max_tokens: number;
  served_by_model: string;
  status: DataModelChangeFixAiResponseStatus;
  stop_reason: string | null;
  input_tokens: number;
  output_tokens: number;
  duration_ms: number;
  error: string | null;
  created_at: string;
};

/** One model_change fix pass AI call with its prompt and response bodies. */
export type DataModelChangeFixAiExchangeDetail = DataModelChangeFixAiExchangeSummary & {
  system_prompt: string;
  user_message: string;
  output_schema: Record<string, unknown>;
  raw_text: string;
  parsed: unknown;
};
