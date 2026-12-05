/** Model-config key for the create-plan prompt (ADR 013). */
export const CODE_PLAN_PROMPT_TYPE = 'ticket_build_code_plan';

/** Model-config key for the revise-plan prompt (ADR 013). */
export const CODE_PLAN_REVISE_PROMPT_TYPE = 'ticket_build_code_plan_revise';

/** A code plan stuck in `planning` this long with no live job in this process is marked failed. */
export const STALE_CODE_PLAN_MS = 30 * 60 * 1000;

export const MAX_FEEDBACK_CHARS = 4000;

/** Caps applied by normalize-code-plan (characters). */
export const MAX_SUMMARY_CHARS = 4000;
export const MAX_SECTION_CHARS = 40000;
export const MAX_REPO_FILES_CHARS = 40000;
export const MAX_REPO_VERIFICATION_CHARS = 8000;
