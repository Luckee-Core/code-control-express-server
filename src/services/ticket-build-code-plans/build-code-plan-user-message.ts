import type { TicketBuildContext } from '../ticket-builds/types';
import { buildCodePlanContextSections } from './build-code-plan-context-sections';
import { CODE_PLAN_FORMAT_EXAMPLE } from './code-plan-format-example';

/**
 * User message for the create-code-plan call: the shared context sections, then a short format
 * example. Pure.
 */
export const buildCodePlanUserMessage = (context: TicketBuildContext): string =>
  [
    ...buildCodePlanContextSections(context),
    `<plan_format_example>\nShape and depth only (not this ticket):\n\n${CODE_PLAN_FORMAT_EXAMPLE}\n</plan_format_example>`,
  ].join('\n\n');
