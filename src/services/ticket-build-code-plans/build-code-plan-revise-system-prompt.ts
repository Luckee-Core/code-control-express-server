import { CODE_PLAN_SECTION_RULES } from './code-plan-section-rules';

/**
 * System prompt for the revise-code-plan call: apply the team's feedback to an existing exhaustive
 * plan, keep everything else word for word, and keep names consistent (ADR 013).
 */
export const buildCodePlanReviseSystemPrompt = (): string => `You revise an exhaustive implementation plan for one ticket across the repos of a software system. You get the same context the plan was written from, the current plan and the team's feedback.

Apply the feedback. Keep every section and every repo file list the feedback does not touch word for word. Then re-check consistency: anything renamed, added or removed (a column, operation, endpoint, type, path or state name) is changed in every section and every repo's files that use it. Return the whole plan, not only the changed parts.

If the feedback asks for something outside the rules below, apply what fits and say what you left out in the summary.

${CODE_PLAN_SECTION_RULES}`;
