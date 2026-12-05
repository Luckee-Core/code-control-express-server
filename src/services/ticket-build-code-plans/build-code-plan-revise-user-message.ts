import type { TicketBuildCodePlan } from '../../model/ticket-build-code-plan';
import type { TicketBuildCodePlanRepo } from '../../model/ticket-build-code-plan-repo';
import type { TicketBuildRepo } from '../../model/ticket-build-repo';
import type { TicketBuildContext } from '../ticket-builds/types';
import { buildCodePlanContextSections } from './build-code-plan-context-sections';
import { CODE_PLAN_SECTIONS } from './code-plan-sections';

/**
 * User message for the revise-code-plan call: the shared context sections, the current plan (every
 * section and each repo's files and verification) and the feedback. Pure.
 */
export const buildCodePlanReviseUserMessage = (input: {
  context: TicketBuildContext;
  plan: TicketBuildCodePlan;
  planRepos: TicketBuildCodePlanRepo[];
  buildRepos: TicketBuildRepo[];
  feedback: string;
}): string => {
  const buildRepoById = new Map(input.buildRepos.map((repo) => [repo.id, repo]));
  const current = [
    `Plan version ${input.plan.version}`,
    `## Summary\n${input.plan.summary}`,
    ...CODE_PLAN_SECTIONS.map((section) => `## ${section.heading}\n${input.plan[section.column]}`),
    `## Missing roles note\n${input.plan.missing_roles_note || '(none)'}`,
    ...input.planRepos.map((planRepo) => {
      const repo = buildRepoById.get(planRepo.ticket_build_repo_id);
      return [
        `## Repo ${repo?.repo_full_name ?? planRepo.ticket_build_repo_id} (software_system_repo_id: ${repo?.software_system_repo_id ?? 'unknown'}, changes_needed: ${planRepo.changes_needed})`,
        `### Files\n${planRepo.files_md}`,
        `### Verification\n${planRepo.verification_md || '(none)'}`,
      ].join('\n');
    }),
  ].join('\n\n');

  return [
    ...buildCodePlanContextSections(input.context),
    `<current_plan>\n${current}\n</current_plan>`,
    `<feedback>\n${input.feedback.trim()}\n</feedback>`,
  ].join('\n\n');
};
