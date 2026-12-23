/**
 * AI model configuration per prompt type.
 *
 * Claude Opus 5.5 always uses adaptive thinking; depth is controlled with `effort`.
 * Sampling parameters are intentionally absent; output shape is constrained by structured outputs.
 */
export type ModelConfig = {
  model: string;
  maxTokens: number;
  effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
};

export const DEFAULT_CLAUDE_MODEL = 'claude-opus-5-5';

const CONFIGS: Record<string, ModelConfig> = {
  data_model_proposal: {
    model: DEFAULT_CLAUDE_MODEL,
    maxTokens: 64000,
    effort: 'high',
  },
  /** Ticket build code plan: exhaustive plan + per-repo file plans (ADR 013). */
  ticket_build_code_plan: {
    model: DEFAULT_CLAUDE_MODEL,
    maxTokens: 64000,
    effort: 'high',
  },
  /** Ticket build code plan revise: the plan again with the team's feedback applied (ADR 013). */
  ticket_build_code_plan_revise: {
    model: DEFAULT_CLAUDE_MODEL,
    maxTokens: 64000,
    effort: 'high',
  },
  /** PR agent: edits to one project PR from feedback. */
  pr_agent: {
    model: DEFAULT_CLAUDE_MODEL,
    maxTokens: 64000,
    effort: 'high',
  },
  /** Data model change agent: edits one repo's code to a new data-model version (data-model-changes). */
  model_change_agent: {
    model: DEFAULT_CLAUDE_MODEL,
    maxTokens: 64000,
    effort: 'high',
  },
  /** Convention agent: proposed convention changes from an approved PR change. */
  convention_agent: {
    model: DEFAULT_CLAUDE_MODEL,
    maxTokens: 32000,
    effort: 'high',
  },
  /** Template agent, pass 1: which template repo files it needs to read. */
  template_agent_select: {
    model: DEFAULT_CLAUDE_MODEL,
    maxTokens: 8000,
    effort: 'medium',
  },
  /** Create codebase from an update (ADR 018), customer stage: which CRM customer the text is about. */
  create_codebase_customer: {
    model: DEFAULT_CLAUDE_MODEL,
    maxTokens: 4000,
    effort: 'low',
  },
  /** Create codebase from an update (ADR 018), project stage: existing software system, or a new name + description. */
  create_codebase_project: {
    model: DEFAULT_CLAUDE_MODEL,
    maxTokens: 4000,
    effort: 'low',
  },
  /** Create codebase from an update (ADR 018), project type stage: which setup preset. */
  create_codebase_project_type: {
    model: DEFAULT_CLAUDE_MODEL,
    maxTokens: 2000,
    effort: 'low',
  },
  /** Template agent, pass 2: edits to codegen templates, scaffold and ADRs. */
  template_agent: {
    model: DEFAULT_CLAUDE_MODEL,
    maxTokens: 64000,
    effort: 'high',
  },
};

/**
 * Get model config for a prompt type.
 */
export const getModelConfig = (messageType: string): ModelConfig => {
  const config = CONFIGS[messageType];
  if (!config) {
    throw new Error(`Unknown message type: ${messageType}`);
  }
  return config;
};
