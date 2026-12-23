export type CreateCodebaseProjectTypeAiResponseStatus = 'ok' | 'error';

/** Input for recordCreateCodebaseProjectTypeAiExchange: the create-codebase project type prompt's request + response + exchange in one transaction. */
export type RecordCreateCodebaseProjectTypeAiExchangeInput = {
  create_codebase_run_id: string;
  model: string;
  max_tokens: number;
  system_prompt: string;
  user_message: string;
  output_schema: Record<string, unknown>;
  status: CreateCodebaseProjectTypeAiResponseStatus;
  raw_text: string;
  parsed: unknown;
  stop_reason: string | null;
  served_by_model: string;
  input_tokens: number;
  output_tokens: number;
  duration_ms: number;
  error: string | null;
};

/** One create-codebase project type AI call, without the prompt and response bodies (list view). */
export type CreateCodebaseProjectTypeAiExchangeSummary = {
  exchange_id: string;
  create_codebase_run_id: string;
  request_id: string;
  response_id: string;
  model: string;
  max_tokens: number;
  served_by_model: string;
  status: CreateCodebaseProjectTypeAiResponseStatus;
  stop_reason: string | null;
  input_tokens: number;
  output_tokens: number;
  duration_ms: number;
  error: string | null;
  created_at: string;
};

/** One create-codebase project type AI call with its prompt and response bodies. */
export type CreateCodebaseProjectTypeAiExchangeDetail = CreateCodebaseProjectTypeAiExchangeSummary & {
  system_prompt: string;
  user_message: string;
  output_schema: Record<string, unknown>;
  raw_text: string;
  parsed: unknown;
};
