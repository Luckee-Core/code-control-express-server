import type { CreateCodebaseRunStageKey } from '../../model/create-codebase-run';

/** Model-config keys, one per prompt (each has its own AI table trio; storage ADR 027). */
export const CUSTOMER_PROMPT_TYPE = 'create_codebase_customer';
export const PROJECT_PROMPT_TYPE = 'create_codebase_project';
export const PROJECT_TYPE_PROMPT_TYPE = 'create_codebase_project_type';

/** The fixed stages, in order, with their stored position. */
export const CREATE_CODEBASE_STAGES: readonly CreateCodebaseRunStageKey[] = [
  'customer',
  'project',
  'project_type',
  'create_project',
  'apply_preset',
  'data_model',
];

export const stagePosition = (stage: CreateCodebaseRunStageKey): number => CREATE_CODEBASE_STAGES.indexOf(stage) + 1;

/** Project type used when the text gives no reason to pick another, and when the project type call fails. */
export const DEFAULT_PRESET_KEY = 'standard';

/** Preset never offered to the project type prompt (no repos). */
export const EXCLUDED_PRESET_KEYS: readonly string[] = ['none'];

/** GitHub owner the preset's repos are created under (must be in GITHUB_ALLOWED_OWNERS). */
export const readCreateCodebaseGithubOwner = (): string =>
  process.env.CREATE_CODEBASE_GITHUB_OWNER?.trim() || 'Luckee-Core';

const DEFAULT_SYNC_WAIT_MS = 25_000;
/** Callers time out at 110s (Status Update Manager) and the gateways at 120s; never wait close to that. */
const MAX_SYNC_WAIT_MS = 90_000;

/**
 * How long POST /from-update waits for the run before answering 202 with the run so far. The stages keep
 * going in the background either way.
 */
export const readCreateCodebaseSyncWaitMs = (): number => {
  const raw = Number(process.env.CREATE_CODEBASE_SYNC_WAIT_MS?.trim());
  if (!Number.isFinite(raw) || raw < 0) return DEFAULT_SYNC_WAIT_MS;
  return Math.min(raw, MAX_SYNC_WAIT_MS);
};

/** Request body limits. */
export const MAX_TEXT_CHARS = 4000;
export const MAX_SOURCE_CHARS = 100;
export const MAX_EXTERNAL_KEY_CHARS = 200;
export const MAX_TIME_ZONE_CHARS = 100;

/** Caps on what the AI may suggest. */
export const MAX_NAME_CHARS = 120;
export const MAX_DESCRIPTION_CHARS = 1000;
export const MAX_REASON_CHARS = 500;
