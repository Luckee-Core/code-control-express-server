export type TicketBuildCodePlanReviseAiResponseStatus = 'ok' | 'error';

/** Input for recordTicketBuildCodePlanReviseAiExchange: the revise-plan prompt's request + response + exchange in one transaction. */
export type RecordTicketBuildCodePlanReviseAiExchangeInput = {
  ticket_build_code_plan_id: string;
  model: string;
  max_tokens: number;
  system_prompt: string;
  user_message: string;
  output_schema: Record<string, unknown>;
  status: TicketBuildCodePlanReviseAiResponseStatus;
  raw_text: string;
  parsed: unknown;
  stop_reason: string | null;
  served_by_model: string;
  input_tokens: number;
  output_tokens: number;
  duration_ms: number;
  error: string | null;
};

/** One revise-plan AI call, without the prompt and response bodies (list view). */
export type TicketBuildCodePlanReviseAiExchangeSummary = {
  exchange_id: string;
  ticket_build_code_plan_id: string;
  request_id: string;
  response_id: string;
  model: string;
  max_tokens: number;
  served_by_model: string;
  status: TicketBuildCodePlanReviseAiResponseStatus;
  stop_reason: string | null;
  input_tokens: number;
  output_tokens: number;
  duration_ms: number;
  error: string | null;
  created_at: string;
};

/** One revise-plan AI call with its prompt and response bodies. */
export type TicketBuildCodePlanReviseAiExchangeDetail = TicketBuildCodePlanReviseAiExchangeSummary & {
  system_prompt: string;
  user_message: string;
  output_schema: Record<string, unknown>;
  raw_text: string;
  parsed: unknown;
};
