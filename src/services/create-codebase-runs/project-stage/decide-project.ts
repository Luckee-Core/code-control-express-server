import type { CodebaseProjectOption } from '../types';
import { isSameCodebaseName } from '../to-codebase-name-slug';
import type { CodebaseProjectSuggestion } from './parse-response';

export type CodebaseProjectDecision =
  | { kind: 'existing'; project: CodebaseProjectOption; matchedByName: boolean }
  | { kind: 'create'; name: string; description: string }
  | { kind: 'invalid'; reason: string };

/**
 * What the project stage does with a cleaned suggestion. 'existing' → stop with "already exists"; 'new' with the
 * same name as one of the customer's systems (ignoring case, punctuation and spacing) → also "already exists" (never a second system with
 * the same name); else create. Pure.
 */
export const decideCodebaseProject = (
  suggestion: CodebaseProjectSuggestion,
  projects: CodebaseProjectOption[],
): CodebaseProjectDecision => {
  if (suggestion.decision === 'existing') {
    const project = projects.find((candidate) => candidate.id === suggestion.softwareSystemId);
    if (project) return { kind: 'existing', project, matchedByName: false };
    return { kind: 'invalid', reason: 'Unknown software system id' };
  }
  if (suggestion.decision === 'new') {
    const same = projects.find((candidate) => isSameCodebaseName(candidate.name, suggestion.name));
    if (same) return { kind: 'existing', project: same, matchedByName: true };
    return { kind: 'create', name: suggestion.name, description: suggestion.description };
  }
  return { kind: 'invalid', reason: suggestion.reason };
};
