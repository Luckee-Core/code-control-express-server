import { MAX_DESCRIPTION_CHARS, MAX_NAME_CHARS, MAX_REASON_CHARS } from '../config';
import { readSuggestionText } from '../read-suggestion-text';

/** Cleaned project suggestion; 'invalid' when the answer can be used neither way. */
export type CodebaseProjectSuggestion =
  | { decision: 'existing'; softwareSystemId: string; reason: string }
  | { decision: 'new'; name: string; description: string; reason: string }
  | { decision: 'invalid'; reason: string };

/**
 * Cleans the project prompt's JSON; never trusts the model. 'existing' needs an id that is one of the ids
 * shown; an unknown id with a usable name reads as 'new'. 'new' needs a non-empty name. Anything else is
 * 'invalid'. Pure.
 */
export const parseCodebaseProjectResponse = (
  json: unknown,
  input: { projectIds: string[] },
): CodebaseProjectSuggestion => {
  const raw = json && typeof json === 'object' ? (json as Record<string, unknown>) : {};
  const decision = typeof raw.decision === 'string' ? raw.decision.trim().toLowerCase() : '';
  const reason = readSuggestionText(raw.reason, MAX_REASON_CHARS);
  const name = readSuggestionText(raw.name, MAX_NAME_CHARS);
  const description = readSuggestionText(raw.description, MAX_DESCRIPTION_CHARS);
  if (decision === 'existing') {
    const id = typeof raw.softwareSystemId === 'string' ? raw.softwareSystemId.trim() : '';
    if (id && input.projectIds.includes(id)) {
      return { decision: 'existing', softwareSystemId: id, reason };
    }
  }
  if (name) {
    return { decision: 'new', name, description, reason };
  }
  return { decision: 'invalid', reason: reason || 'No usable project name in the answer' };
};
