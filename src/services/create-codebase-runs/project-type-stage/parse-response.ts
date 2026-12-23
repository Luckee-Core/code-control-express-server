import { DEFAULT_PRESET_KEY, MAX_REASON_CHARS } from '../config';
import { readSuggestionText } from '../read-suggestion-text';

/** Cleaned project type suggestion. `presetKey` is always one of the keys shown, or the default. */
export type CodebaseProjectTypeSuggestion = { presetKey: string; reason: string; defaulted: boolean };

/**
 * Cleans the project type prompt's JSON; never trusts the model. A key that is not one of the keys shown
 * falls back to `standard` (`defaulted: true`). Pure.
 */
export const parseCodebaseProjectTypeResponse = (
  json: unknown,
  input: { presetKeys: string[] },
): CodebaseProjectTypeSuggestion => {
  const raw = json && typeof json === 'object' ? (json as Record<string, unknown>) : {};
  const key = typeof raw.presetKey === 'string' ? raw.presetKey.trim() : '';
  const reason = readSuggestionText(raw.reason, MAX_REASON_CHARS);
  if (key && input.presetKeys.includes(key)) {
    return { presetKey: key, reason, defaulted: false };
  }
  return { presetKey: DEFAULT_PRESET_KEY, reason: key ? `Unknown preset "${key}" ignored` : reason, defaulted: true };
};
