import { DEFAULT_PRESET_KEY } from '../config';
import type { CodebasePresetOption } from '../types';

/**
 * Prompt for the project type stage of "Create codebase": which setup preset (project type) the new codebase
 * uses. The default is `standard`; another type only when the text asks for it. The model only suggests; code
 * checks the key. The user message is JSON with the text and each preset's key, name and description. Pure.
 */
export const buildCodebaseProjectTypePrompt = (input: {
  text: string;
  presets: CodebasePresetOption[];
}): { systemPrompt: string; userMessage: string } => {
  const systemPrompt = [
    'You read one short request from a software consultant asking to start a new codebase (a software project to be built).',
    'Decide only which PROJECT TYPE (setup preset) it uses, from the "presets" list. You do not create anything; you only suggest.',
    '',
    'Return JSON with:',
    `- presetKey: the "key" of one preset copied exactly from the list. Use "${DEFAULT_PRESET_KEY}" unless the text clearly asks for another type: pick a Supabase preset only when the text says Supabase, or asks for its own deployment per customer on Supabase. When unsure, "${DEFAULT_PRESET_KEY}".`,
    '- reason: one short sentence saying why.',
    '',
    'Never invent a key.',
  ].join('\n');
  const userMessage = JSON.stringify({ text: input.text, presets: input.presets }, null, 2);
  return { systemPrompt, userMessage };
};
