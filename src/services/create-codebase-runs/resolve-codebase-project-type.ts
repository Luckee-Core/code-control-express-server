import { recordCreateCodebaseProjectTypeAiExchange } from '../../data/create-codebase-project-type-ai-exchanges';
import { listSetupPresets } from '../../data/setup-presets';
import type { CreateCodebaseRun } from '../../model/create-codebase-run';
import type { CanonicalDataClient } from '../canonical-data-client';
import { DEFAULT_PRESET_KEY, EXCLUDED_PRESET_KEYS, PROJECT_TYPE_PROMPT_TYPE } from './config';
import {
  buildCodebaseProjectTypePrompt,
  CODEBASE_PROJECT_TYPE_SCHEMA,
  parseCodebaseProjectTypeResponse,
} from './project-type-stage';
import { runCodebasePrompt } from './run-codebase-prompt';
import type { CodebasePresetOption, CreateCodebaseAiClient } from './types';

export type ResolvedCodebaseProjectType = { kind: 'resolved'; presetKey: string; note: string } | { kind: 'failed'; error: string };

/**
 * Project type stage. Offers the active setup presets except `none`; the AI only suggests (project type
 * prompt, its own trio). An unknown key or a failed call falls back to `standard`. Fails only when the chosen
 * preset is not active.
 */
export const resolveCodebaseProjectType = async (
  client: CanonicalDataClient,
  ai: CreateCodebaseAiClient,
  run: CreateCodebaseRun,
): Promise<ResolvedCodebaseProjectType> => {
  const presets: CodebasePresetOption[] = (await listSetupPresets(client))
    .filter((preset) => preset.is_active && !EXCLUDED_PRESET_KEYS.includes(preset.key))
    .map((preset) => ({ key: preset.key, name: preset.name, description: preset.description }));
  const keys = presets.map((preset) => preset.key);

  const { systemPrompt, userMessage } = buildCodebaseProjectTypePrompt({ text: run.input_text, presets });
  const outcome = await runCodebasePrompt({
    ai,
    promptType: PROJECT_TYPE_PROMPT_TYPE,
    systemPrompt,
    userMessage,
    schema: CODEBASE_PROJECT_TYPE_SCHEMA,
    parse: (json) => parseCodebaseProjectTypeResponse(json, { presetKeys: keys }),
    record: (call) => recordCreateCodebaseProjectTypeAiExchange(client, { ...call, create_codebase_run_id: run.id }),
    label: 'project type',
  });

  const presetKey = outcome.ok ? outcome.value.presetKey : DEFAULT_PRESET_KEY;
  if (!keys.includes(presetKey)) {
    return { kind: 'failed', error: `Project type "${presetKey}" is not an active setup preset` };
  }
  const note = !outcome.ok
    ? `Project type AI call failed (${outcome.error}); using ${presetKey}`
    : outcome.value.defaulted
      ? `Using ${presetKey} (${outcome.value.reason || 'no usable answer'})`
      : `${presetKey}${outcome.value.reason ? `: ${outcome.value.reason}` : ''}`;
  return { kind: 'resolved', presetKey, note };
};
