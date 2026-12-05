import type Anthropic from '@anthropic-ai/sdk';
import { recordTicketBuildCodePlanAiExchange } from '../../data/ticket-build-code-plan-ai-exchanges';
import { listTicketBuildReposByBuildId } from '../../data/ticket-build-repos';
import type { TicketBuild } from '../../model/ticket-build';
import type { RecordTicketBuildCodePlanAiExchangeInput } from '../../model/ticket-build-code-plan-ai-exchange';
import type { TicketBuildCodePlan } from '../../model/ticket-build-code-plan';
import { generateStructuredCompletion, getModelConfig, StructuredCompletionError } from '../ai';
import type { CanonicalDataClient } from '../canonical-data-client';
import { loadTicketBuildContext } from '../ticket-builds/load-ticket-build-context';
import { activeCodePlans } from './active-code-plans';
import { buildCodePlanSystemPrompt } from './build-code-plan-system-prompt';
import { buildCodePlanUserMessage } from './build-code-plan-user-message';
import { CODE_PLAN_SCHEMA } from './code-plan-schema';
import { CODE_PLAN_PROMPT_TYPE } from './config';
import { failCodePlan } from './fail-code-plan';
import { normalizeCodePlan } from './normalize-code-plan';
import { saveCodePlanResult } from './save-code-plan-result';

const recordSafely = async (client: CanonicalDataClient, input: RecordTicketBuildCodePlanAiExchangeInput): Promise<void> => {
  try {
    await recordTicketBuildCodePlanAiExchange(client, input);
  } catch (error) {
    console.error('❌ [code-plans] Failed to record create-plan AI call', { plan: input.ticket_build_code_plan_id, error });
  }
};

/**
 * Writes code plan v1 of a build: loads repo context, runs the create-code-plan prompt, records the
 * call in the ticket_build_code_plan_ai_* tables, normalizes and stores the plan.
 */
const runCodePlan = async (
  client: CanonicalDataClient,
  anthropic: Anthropic,
  input: { build: TicketBuild; plan: TicketBuildCodePlan },
): Promise<void> => {
  const { build, plan } = input;
  const repos = await listTicketBuildReposByBuildId(client, build.id);
  const context = await loadTicketBuildContext(client, build, repos);
  const config = getModelConfig(CODE_PLAN_PROMPT_TYPE);
  const systemPrompt = buildCodePlanSystemPrompt();
  const userMessage = buildCodePlanUserMessage(context);
  const startedAt = Date.now();
  const request = {
    ticket_build_code_plan_id: plan.id,
    model: config.model,
    max_tokens: config.maxTokens,
    system_prompt: systemPrompt,
    user_message: userMessage,
    output_schema: CODE_PLAN_SCHEMA,
  };

  console.log('🤖 [code-plans] Writing plan', { build: build.id, plan: plan.id, repos: context.repos.length, chars: userMessage.length });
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
    console.log('✅ [code-plans] Plan ready', { plan: plan.id, version: plan.version, fixes: normalized.notes });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Planning failed';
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
 * Starts writing code plan v1 in the background; failures mark the plan failed and the build
 * plan_failed.
 */
export const startCodePlan = (
  client: CanonicalDataClient,
  anthropic: Anthropic,
  input: { build: TicketBuild; plan: TicketBuildCodePlan },
): void => {
  activeCodePlans.add(input.plan.id);
  void runCodePlan(client, anthropic, input)
    .catch(async (error: Error & { usage?: { input_tokens: number; output_tokens: number } | null }) => {
      console.error('❌ [code-plans] Planning failed', { plan: input.plan.id, error: error.message });
      await failCodePlan(client, { buildId: input.build.id, codePlanId: input.plan.id, error: error.message, usage: error.usage ?? null });
    })
    .finally(() => activeCodePlans.delete(input.plan.id));
};
