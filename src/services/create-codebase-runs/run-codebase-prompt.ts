import { generateStructuredCompletion, getModelConfig, StructuredCompletionError } from '../ai';
import type { CreateCodebaseAiClient } from './types';

/** What every stage records in its own AI table trio (the record input minus the run id). */
export type CodebasePromptRecord = {
  model: string;
  max_tokens: number;
  system_prompt: string;
  user_message: string;
  output_schema: Record<string, unknown>;
  status: 'ok' | 'error';
  raw_text: string;
  parsed: unknown;
  stop_reason: string | null;
  served_by_model: string;
  input_tokens: number;
  output_tokens: number;
  duration_ms: number;
  error: string | null;
};

export type CodebasePromptOutcome<T> = { ok: true; value: T } | { ok: false; error: string };

/**
 * Runs one stage prompt of this flow: calls the model with the stage's schema, cleans the answer with
 * `parse` (the model only suggests), and hands the call to `record` (the stage's own trio). A failed record is
 * logged and never fails the stage. Never throws on AI errors; returns `{ ok: false, error }`.
 */
export const runCodebasePrompt = async <T>(input: {
  ai: CreateCodebaseAiClient;
  promptType: string;
  systemPrompt: string;
  userMessage: string;
  schema: Record<string, unknown>;
  parse: (json: unknown) => T;
  record: (call: CodebasePromptRecord) => Promise<unknown>;
  label: string;
}): Promise<CodebasePromptOutcome<T>> => {
  const config = getModelConfig(input.promptType);
  const base = {
    model: config.model,
    max_tokens: config.maxTokens,
    system_prompt: input.systemPrompt,
    user_message: input.userMessage,
    output_schema: input.schema,
  };
  const recordSafely = async (call: CodebasePromptRecord): Promise<void> => {
    try {
      await input.record(call);
    } catch (error) {
      console.error(`❌ [create-codebase] Failed to record ${input.label} AI call`, error);
    }
  };

  const startedAt = Date.now();
  console.log(`🤖 [create-codebase] ${input.label} prompt`, { model: config.model });
  try {
    const result = await generateStructuredCompletion<unknown>(input.ai, {
      systemPrompt: input.systemPrompt,
      userMessage: input.userMessage,
      model: config.model,
      maxTokens: config.maxTokens,
      effort: config.effort,
      schema: input.schema,
    });
    const value = input.parse(result.json);
    await recordSafely({
      ...base,
      status: 'ok',
      raw_text: result.rawText,
      parsed: value,
      stop_reason: result.stopReason,
      served_by_model: result.servedByModel,
      input_tokens: result.usage.input_tokens,
      output_tokens: result.usage.output_tokens,
      duration_ms: Date.now() - startedAt,
      error: null,
    });
    return { ok: true, value };
  } catch (error) {
    const message = error instanceof Error ? error.message : `${input.label} AI call failed`;
    const failure = error instanceof StructuredCompletionError ? error : null;
    await recordSafely({
      ...base,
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
    console.warn(`⚠️ [create-codebase] ${input.label} prompt failed: ${message}`);
    return { ok: false, error: message };
  }
};
