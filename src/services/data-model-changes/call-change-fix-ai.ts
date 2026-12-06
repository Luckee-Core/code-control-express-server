import { recordDataModelChangeFixAiExchange } from '../../data/data-model-change-fix-ai-exchanges';
import { generateStructuredCompletion, getModelConfig, StructuredCompletionError } from '../ai';
import { addRunUsage } from '../agent-runs/add-run-usage';
import { requireAnthropic } from '../agent-runs/call-agent-ai';
import type { CanonicalDataClient } from '../canonical-data-client';
import { MODEL_CHANGE_CONFIG_KEY } from './config';

/**
 * The data model change agent's fix pass prompt: one structured AI call, recorded in its own
 * data_model_change_fix_ai_* tables (also on failure), with the tokens and duration added to the run.
 * Throws on failure.
 */
export const callChangeFixAi = async <T>(
  client: CanonicalDataClient,
  input: {
    runId: string;
    fixPass: number;
    leftoverCount: number;
    systemPrompt: string;
    userMessage: string;
    schema: Record<string, unknown>;
  },
): Promise<T> => {
  const anthropic = requireAnthropic();
  const config = getModelConfig(MODEL_CHANGE_CONFIG_KEY);
  const started = Date.now();
  let usage = { input_tokens: 0, output_tokens: 0 };

  const record = async (fields: {
    status: 'ok' | 'error';
    raw_text: string;
    parsed: unknown;
    stop_reason: string | null;
    served_by_model: string;
    error: string | null;
  }): Promise<void> => {
    const duration = Date.now() - started;
    try {
      await recordDataModelChangeFixAiExchange(client, {
        agent_run_id: input.runId,
        fix_pass: input.fixPass,
        leftover_count: input.leftoverCount,
        model: config.model,
        max_tokens: config.maxTokens,
        system_prompt: input.systemPrompt,
        user_message: input.userMessage,
        output_schema: input.schema,
        input_tokens: usage.input_tokens,
        output_tokens: usage.output_tokens,
        duration_ms: duration,
        ...fields,
      });
      await addRunUsage(client, input.runId, {
        model: fields.served_by_model || config.model,
        input_tokens: usage.input_tokens,
        output_tokens: usage.output_tokens,
        duration_ms: duration,
      });
    } catch (error) {
      console.warn('⚠️ [data-model-changes] Could not record fix pass AI call', { runId: input.runId, error: error instanceof Error ? error.message : error });
    }
  };

  console.log('🤖 [data-model-changes] Fix pass', { runId: input.runId, pass: input.fixPass, model: config.model });
  try {
    const result = await generateStructuredCompletion<T>(anthropic, {
      systemPrompt: input.systemPrompt,
      userMessage: input.userMessage,
      model: config.model,
      maxTokens: config.maxTokens,
      effort: config.effort,
      schema: input.schema,
    });
    usage = result.usage;
    await record({
      status: 'ok',
      raw_text: result.rawText,
      parsed: result.json,
      stop_reason: result.stopReason,
      served_by_model: result.servedByModel,
      error: null,
    });
    return result.json;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (error instanceof StructuredCompletionError) {
      usage = error.usage ?? usage;
      await record({ status: 'error', raw_text: error.rawText, parsed: null, stop_reason: error.stopReason, served_by_model: error.servedByModel, error: message });
    } else {
      await record({ status: 'error', raw_text: '', parsed: null, stop_reason: null, served_by_model: '', error: message });
    }
    throw error;
  }
};
