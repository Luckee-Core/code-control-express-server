import type Anthropic from '@anthropic-ai/sdk';
import { recordTicketBuildCodePlanReviseAiExchange } from '../../data/ticket-build-code-plan-revise-ai-exchanges';
import { listTicketBuildCodePlanReposByCodePlanId } from '../../data/ticket-build-code-plan-repos';
import { listTicketBuildReposByBuildId } from '../../data/ticket-build-repos';
import type { TicketBuild } from '../../model/ticket-build';
import type { TicketBuildCodePlan } from '../../model/ticket-build-code-plan';
import type { RecordTicketBuildCodePlanReviseAiExchangeInput } from '../../model/ticket-build-code-plan-revise-ai-exchange';
import { generateStructuredCompletion, getModelConfig, StructuredCompletionError } from '../ai';
import type { CanonicalDataClient } from '../canonical-data-client';
import { loadTicketBuildContext } from '../ticket-builds/load-ticket-build-context';
import { activeCodePlans } from './active-code-plans';
import { buildCodePlanReviseSystemPrompt } from './build-code-plan-revise-system-prompt';
import { buildCodePlanReviseUserMessage } from './build-code-plan-revise-user-message';
import { CODE_PLAN_SCHEMA } from './code-plan-schema';
import { CODE_PLAN_REVISE_PROMPT_TYPE } from './config';
import { failCodePlan } from './fail-code-plan';
import { normalizeCodePlan } from './normalize-code-plan';
import { saveCodePlanResult } from './save-code-plan-result';

type RunInput = {
  build: TicketBuild;
  /** The new version being written (status planning). */
  plan: TicketBuildCodePlan;
  /** The plan the feedback is about. */
  source: TicketBuildCodePlan;
  feedback: string;
};

const recordSafely = async (client: CanonicalDataClient, input: RecordTicketBuildCodePlanReviseAiExchangeInput): Promise<void> => {
  try {
    await recordTicketBuildCodePlanReviseAiExchange(client, input);
  } catch (error) {
    console.error('❌ [code-plans] Failed to record revise-plan AI call', { plan: input.ticket_build_code_plan_id, error });
  }
};

/**
 * Writes a revised code plan: reloads repo context, runs the revise-code-plan prompt with the source
 * plan and the feedback, records the call in the ticket_build_code_plan_revise_ai_* tables, normalizes
 * and stores the new version.
 */
const runCodePlanRevise = async (client: CanonicalDataClient, anthropic: Anthropic, input: RunInput): Promise<void> => {
  const { build, plan, source } = input;
  const [repos, sourceRepos] = await Promise.all([
    listTicketBuildReposByBuildId(client, build.id),
    listTicketBuildCodePlanReposByCodePlanId(client, source.id),
  ]);
  const context = await loadTicketBuildContext(client, build, repos);
  const config = getModelConfig(CODE_PLAN_REVISE_PROMPT_TYPE);
  const systemPrompt = buildCodePlanReviseSystemPrompt();
  const userMessage = buildCodePlanReviseUserMessage({
    context,
    plan: source,
    planRepos: sourceRepos,
    buildRepos: repos,
    feedback: input.feedback,
  });
  const startedAt = Date.now();
  const request = {
    ticket_build_code_plan_id: plan.id,
    model: config.model,
    max_tokens: config.maxTokens,
    system_prompt: systemPrompt,
    user_message: userMessage,
    output_schema: CODE_PLAN_SCHEMA,
  };

  console.log('🤖 [code-plans] Revising plan', { build: build.id, from: source.version, to: plan.version, chars: userMessage.length });
  try {
    const result = await generateStructuredCompletion<unknown>(anthropic, {
      systemPrompt,
      userMessage,
      model: config.model,
      maxTokens: config.maxTokens,
      effort: config.effort,
      schema: CODE_PLAN_SCHEMA,
    });
    await recordSafely(client, {
      ...request,
      status: 'ok',
      raw_text: result.rawText,
      parsed: result.json,
      stop_reason: result.stopReason,
      served_by_model: result.servedByModel,
      input_tokens: result.usage.input_tokens,
      output_tokens: result.usage.output_tokens,
      duration_ms: Date.now() - startedAt,
      error: null,
    });
    const normalized = normalizeCodePlan(result.json, repos);
    await saveCodePlanResult(client, {
      build,
      plan,
      normalized,
      researchUsed: context.research !== null,
      servedByModel: result.servedByModel,
      usage: result.usage,
    });
    console.log('✅ [code-plans] Revised plan ready', { plan: plan.id, version: plan.version, fixes: normalized.notes });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Revising failed';
    const failure = error instanceof StructuredCompletionError ? error : null;
    await recordSafely(client, {
      ...request,
      status: 'error',
      raw_text: failure?.rawText ?? '',
      parsed: null,
      stop_reason: failure?.stopReason ?? null,
      served_by_model: failure?.servedByModel ?? config.model,
      input_tokens: failure?.usage?.input_tokens ?? 0,
      output_tokens: failure?.usage?.output_tokens ?? 0,
      duration_ms: Date.now() - startedAt,
      error: message,
    });
    throw Object.assign(new Error(message), { usage: failure?.usage ?? null });
  }
};

/**
 * Starts writing a revised code plan in the background; failures mark the new version failed and the
 * build plan_failed (the source version stays ready and can be revised again).
 */
export const startCodePlanRevise = (client: CanonicalDataClient, anthropic: Anthropic, input: RunInput): void => {
  activeCodePlans.add(input.plan.id);
  void runCodePlanRevise(client, anthropic, input)
    .catch(async (error: Error & { usage?: { input_tokens: number; output_tokens: number } | null }) => {
      console.error('❌ [code-plans] Revising failed', { plan: input.plan.id, error: error.message });
      await failCodePlan(client, { buildId: input.build.id, codePlanId: input.plan.id, error: error.message, usage: error.usage ?? null });
    })
    .finally(() => activeCodePlans.delete(input.plan.id));
};
