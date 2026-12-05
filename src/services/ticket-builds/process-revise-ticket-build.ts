import { createTicketBuildCodePlan, getLatestReadyTicketBuildCodePlanByBuildId, listTicketBuildCodePlansByBuildId } from '../../data/ticket-build-code-plans';
import { getTicketBuildById, updateTicketBuild } from '../../data/ticket-builds';
import type { TicketBuild } from '../../model/ticket-build';
import { getManagedAnthropicClient, getModelConfig } from '../ai';
import type { CanonicalDataClient } from '../canonical-data-client';
import { CODE_PLAN_PROMPT_TYPE, CODE_PLAN_REVISE_PROMPT_TYPE, MAX_FEEDBACK_CHARS, startCodePlan, startCodePlanRevise } from '../ticket-build-code-plans';
import { TicketBuildRequestError } from './ticket-build-request-error';

/**
 * Revises the build's code plan with the user's feedback: creates the next version (revised from the
 * newest ready plan) and writes it in the background with the revise prompt (ADR 013). When no plan
 * is ready yet (the first plan failed, or a build from before code plans), it writes a fresh plan
 * with the create prompt instead. Allowed while the plan is ready for review or after it failed.
 */
export const processReviseTicketBuild = async (
  client: CanonicalDataClient,
  id: string,
  input: { feedback: string },
): Promise<TicketBuild> => {
  const anthropic = getManagedAnthropicClient();
  if (!anthropic) throw new TicketBuildRequestError(503, 'ANTHROPIC_API_KEY is not set on the Express server');
  const build = await getTicketBuildById(client, id);
  if (!build) throw new TicketBuildRequestError(404, 'Ticket build not found');
  if (build.status !== 'plan_ready' && build.status !== 'plan_failed') {
    throw new TicketBuildRequestError(409, 'Only a plan waiting for review (or a failed plan) can be revised');
  }
  const feedback = input.feedback.trim();
  if (feedback.length > MAX_FEEDBACK_CHARS) throw new TicketBuildRequestError(400, `Feedback is limited to ${MAX_FEEDBACK_CHARS} characters`);

  const [plans, source] = await Promise.all([
    listTicketBuildCodePlansByBuildId(client, id),
    getLatestReadyTicketBuildCodePlanByBuildId(client, id),
  ]);
  if (source && !feedback) throw new TicketBuildRequestError(400, 'Say what should change');
  const version = (plans[0]?.version ?? 0) + 1;
  const plan = await createTicketBuildCodePlan(client, {
    ticket_build_id: id,
    version,
    revised_from_code_plan_id: source?.id ?? null,
    feedback,
    model: getModelConfig(source ? CODE_PLAN_REVISE_PROMPT_TYPE : CODE_PLAN_PROMPT_TYPE).model,
  });
  const updated = (await updateTicketBuild(client, id, { status: 'planning', feedback, error: null })) ?? build;
  if (source) {
    startCodePlanRevise(client, anthropic, { build: updated, plan, source, feedback });
  } else {
    startCodePlan(client, anthropic, { build: updated, plan });
  }
  return updated;
};
