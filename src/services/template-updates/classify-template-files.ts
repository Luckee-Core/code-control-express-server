import type { TemplateContents } from '../codegen';
import { normalizeCodeLayout } from '../template-agent/normalize-code-layout';
import { isMigrationPath } from './config';
import type { TemplateUpdateFinding, TemplateUpdateNotHandled } from './types';

/** Untouched = the same text, or the same tokens (a formatter only re-wrapped it). */
const same = (a: string, b: string): boolean => a === b || normalizeCodeLayout(a) === normalizeCodeLayout(b);

export type ClassifiedTemplateFile = { path: string; action: 'create' | 'update' | 'delete'; content: string; previous_content: string | null };

/**
 * Compares what a kind renders at the baseline template commit and at the target, file by file,
 * with what the repo has. Only files whose render changed are looked at:
 * - new in the template: added when the repo lacks it;
 * - changed: updated when the repo still has the baseline render;
 * - no longer generated: deleted when the repo still has the baseline render;
 * - a repo file that already equals the target render is skipped;
 * - anything else was edited (or deleted) in the repo and is left alone, as a finding.
 * Merge entries and migrations are reported as not handled. Pure: `current` holds the repo's
 * text for every path in `changedPaths` (null = missing).
 */
export const classifyTemplateFiles = (input: {
  kind: TemplateUpdateFinding['kind'];
  baseline: TemplateContents;
  target: TemplateContents;
  current: Map<string, string | null>;
}): { files: ClassifiedTemplateFile[]; findings: TemplateUpdateFinding[]; not_handled: TemplateUpdateNotHandled[] } => {
  const files: ClassifiedTemplateFile[] = [];
  const findings: TemplateUpdateFinding[] = [];
  const notHandled: TemplateUpdateNotHandled[] = [];

  for (const path of changedTemplatePaths(input.baseline, input.target)) {
    const before = input.baseline.files.get(path)?.content ?? null;
    const after = input.target.files.get(path)?.content ?? null;
    if (isMigrationPath(path)) {
      notHandled.push({
        kind: input.kind,
        id: path,
        path,
        reason: 'migration',
        message: 'The template changed this migration. Applied migrations are never rewritten: add a new migration by hand if the change matters.',
      });
      continue;
    }
    const now = input.current.get(path) ?? null;
    if (after !== null && now !== null && same(now, after)) continue;
    const finding = (reason: TemplateUpdateFinding['reason']) =>
      findings.push({ kind: input.kind, path, reason, baseline_content: before, target_content: after, current_content: now });
    if (after === null) {
      if (now === null) continue;
      if (before !== null && same(now, before)) files.push({ path, action: 'delete', content: '', previous_content: now });
      else finding('removed_edited');
      continue;
    }
    if (before === null) {
      if (now === null) files.push({ path, action: 'create', content: after, previous_content: null });
      else finding('edited');
      continue;
    }
    if (now === null) finding('deleted');
    else if (same(now, before)) files.push({ path, action: 'update', content: after, previous_content: now });
    else finding('edited');
  }

  const mergeIds = new Set([...input.baseline.merges.keys(), ...input.target.merges.keys()]);
  for (const id of mergeIds) {
    const before = input.baseline.merges.get(id);
    const after = input.target.merges.get(id);
    if (before?.signature === after?.signature) continue;
    notHandled.push({
      kind: input.kind,
      id,
      path: (after ?? before)!.path,
      reason: 'merge',
      message: !before
        ? 'New wiring step in the template (merge entry). Template updates do not apply wiring: add it by hand if the repo needs it.'
        : !after
          ? 'The template dropped this wiring step (merge entry). Existing wiring is left as is.'
          : 'The template changed this wiring step (merge entry). Template updates do not re-apply wiring: compare the template change and apply it by hand.',
    });
  }
  return { files, findings, not_handled: notHandled };
};

/** Paths whose render differs between the two template commits (added, changed or dropped). */
export const changedTemplatePaths = (baseline: TemplateContents, target: TemplateContents): string[] => {
  const paths = new Set([...baseline.files.keys(), ...target.files.keys()]);
  return [...paths].filter((path) => baseline.files.get(path)?.content !== target.files.get(path)?.content).sort();
};
