/** Lifecycle of one code plan version (create or revise). */
export type TicketBuildCodePlanStatus = 'planning' | 'ready' | 'failed';

/** Section columns of a code plan, in display order (storage ADR 025). */
export const TICKET_BUILD_CODE_PLAN_SECTION_COLUMNS = [
  'context_md',
  'flow_md',
  'folder_tree_md',
  'database_md',
  'models_md',
  'storage_operations_md',
  'api_contracts_md',
  'web_state_md',
  'ai_prompts_md',
  'implementation_order_md',
  'verification_md',
  'out_of_scope_md',
] as const;

export type TicketBuildCodePlanSectionColumn = (typeof TICKET_BUILD_CODE_PLAN_SECTION_COLUMNS)[number];

/** Row in ticket_build_code_plans: one exhaustive plan version for a ticket build. */
export type TicketBuildCodePlan = {
  id: string;
  ticket_build_id: string;
  version: number;
  /** The plan this one revised (no FK; validated by the service). */
  revised_from_code_plan_id: string | null;
  feedback: string;
  status: TicketBuildCodePlanStatus;
  summary: string;
  context_md: string;
  flow_md: string;
  folder_tree_md: string;
  database_md: string;
  models_md: string;
  storage_operations_md: string;
  api_contracts_md: string;
  web_state_md: string;
  ai_prompts_md: string;
  implementation_order_md: string;
  verification_md: string;
  out_of_scope_md: string;
  missing_roles_note: string;
  research_used: boolean;
  model: string;
  input_tokens: number;
  output_tokens: number;
  error: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CreateTicketBuildCodePlanInput = {
  ticket_build_id: string;
  version: number;
  revised_from_code_plan_id: string | null;
  feedback: string;
  model: string;
};

export type UpdateTicketBuildCodePlanInput = {
  status?: TicketBuildCodePlanStatus;
  summary?: string;
  context_md?: string;
  flow_md?: string;
  folder_tree_md?: string;
  database_md?: string;
  models_md?: string;
  storage_operations_md?: string;
  api_contracts_md?: string;
  web_state_md?: string;
  ai_prompts_md?: string;
  implementation_order_md?: string;
  verification_md?: string;
  out_of_scope_md?: string;
  missing_roles_note?: string;
  research_used?: boolean;
  model?: string;
  input_tokens?: number;
  output_tokens?: number;
  error?: string | null;
  completed_at?: string | null;
};
