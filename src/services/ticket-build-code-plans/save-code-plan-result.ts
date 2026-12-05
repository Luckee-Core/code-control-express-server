import { updateTicketBuild } from '../../data/ticket-builds';
import { createTicketBuildCodePlanRepos } from '../../data/ticket-build-code-plan-repos';
import { updateTicketBuildCodePlan } from '../../data/ticket-build-code-plans';
import type { TicketBuild } from '../../model/ticket-build';
import type { TicketBuildCodePlan } from '../../model/ticket-build-code-plan';
import type { CanonicalDataClient } from '../canonical-data-client';
import type { NormalizedCodePlan } from './normalize-code-plan';

/**
 * Stores a finished code plan (create or revise): its sections, its per-repo file plans, status
 * ready; and mirrors summary/model/tokens onto the build, which moves to plan_ready.
 */
export const saveCodePlanResult = async (
  client: CanonicalDataClient,
  input: {
    build: TicketBuild;
    plan: TicketBuildCodePlan;
    normalized: NormalizedCodePlan;
    researchUsed: boolean;
    servedByModel: string;
    usage: { input_tokens: number; output_tokens: number };
  },
): Promise<void> => {
  const { build, plan, normalized, usage } = input;
  await createTicketBuildCodePlanRepos(
    client,
    normalized.repos.map((repo) => ({
      ticket_build_code_plan_id: plan.id,
      ticket_build_repo_id: repo.ticketBuildRepoId,
      position: repo.position,
      changes_needed: repo.changesNeeded,
      files_md: repo.filesMd,
      verification_md: repo.verificationMd,
    })),
  );
  await updateTicketBuildCodePlan(client, plan.id, {
    status: 'ready',
    summary: normalized.summary,
    ...normalized.sections,
    missing_roles_note: normalized.missingRolesNote,
    research_used: input.researchUsed,
    model: input.servedByModel,
    input_tokens: usage.input_tokens,
    output_tokens: usage.output_tokens,
    error: null,
    completed_at: new Date().toISOString(),
  });
  await updateTicketBuild(client, build.id, {
    status: 'plan_ready',
    summary: normalized.summary,
    missing_roles_note: normalized.missingRolesNote,
    research_used: input.researchUsed,
    model: input.servedByModel,
    input_tokens: build.input_tokens + usage.input_tokens,
    output_tokens: build.output_tokens + usage.output_tokens,
    error: null,
  });
};
