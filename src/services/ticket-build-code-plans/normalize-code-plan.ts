import type { TicketBuildCodePlanSectionColumn } from '../../model/ticket-build-code-plan';
import type { TicketBuildRepo } from '../../model/ticket-build-repo';
import { CODE_PLAN_SECTIONS } from './code-plan-sections';
import { MAX_REPO_FILES_CHARS, MAX_REPO_VERIFICATION_CHARS, MAX_SECTION_CHARS, MAX_SUMMARY_CHARS } from './config';

export type NormalizedCodePlan = {
  summary: string;
  sections: Record<TicketBuildCodePlanSectionColumn, string>;
  missingRolesNote: string;
  /** One entry per included build repo, in build order. */
  repos: { ticketBuildRepoId: string; position: number; changesNeeded: boolean; filesMd: string; verificationMd: string }[];
  /** Things normalization fixed (logged). */
  notes: string[];
};

const NO_CHANGES = 'No changes planned for this repo.';

const text = (value: unknown, max: number, notes: string[], label: string): string => {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (trimmed.length <= max) return trimmed;
  notes.push(`${label} cut to ${max} characters`);
  return `${trimmed.slice(0, max - 1)}…`;
};

/**
 * Validates the model's code plan against the build's included repos: unknown or duplicate repo ids
 * are dropped, every included repo gets a row (missing → no changes), empty sections become "None.",
 * text is trimmed and capped. Pure.
 */
export const normalizeCodePlan = (json: unknown, repos: TicketBuildRepo[]): NormalizedCodePlan => {
  const root = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
  const notes: string[] = [];
  const included = repos.filter((repo) => repo.included);
  const byId = new Map(included.map((repo) => [repo.software_system_repo_id, repo]));
  const seen = new Map<string, { changes: boolean; files: string; verification: string }>();

  for (const raw of Array.isArray(root.repos) ? root.repos : []) {
    const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const id = typeof item.software_system_repo_id === 'string' ? item.software_system_repo_id.trim() : '';
    const repo = byId.get(id);
    if (!repo) {
      notes.push(`dropped plan for unknown repo id "${id}"`);
      continue;
    }
    if (seen.has(id)) {
      notes.push(`dropped duplicate plan for ${repo.repo_full_name}`);
      continue;
    }
    seen.set(id, {
      changes: item.changes_needed === true,
      files: text(item.files, MAX_REPO_FILES_CHARS, notes, `${repo.repo_full_name} files`),
      verification: text(item.verification, MAX_REPO_VERIFICATION_CHARS, notes, `${repo.repo_full_name} verification`),
    });
  }

  const sections = {} as Record<TicketBuildCodePlanSectionColumn, string>;
  for (const section of CODE_PLAN_SECTIONS) {
    const value = text(root[section.key], MAX_SECTION_CHARS, notes, section.heading);
    if (!value) notes.push(`${section.heading} was empty`);
    sections[section.column] = value || 'None.';
  }

  return {
    summary: text(root.summary, MAX_SUMMARY_CHARS, notes, 'Summary'),
    sections,
    missingRolesNote: text(root.missing_roles_note, MAX_SUMMARY_CHARS, notes, 'Missing roles note'),
    repos: included.map((repo) => {
      const entry = seen.get(repo.software_system_repo_id);
      if (!entry) {
        notes.push(`no plan returned for ${repo.repo_full_name}; marked no changes`);
        return { ticketBuildRepoId: repo.id, position: repo.position, changesNeeded: false, filesMd: NO_CHANGES, verificationMd: '' };
      }
      const changesNeeded = entry.changes && entry.files.length > 0;
      return {
        ticketBuildRepoId: repo.id,
        position: repo.position,
        changesNeeded,
        filesMd: entry.files || NO_CHANGES,
        verificationMd: changesNeeded ? entry.verification : '',
      };
    }),
    notes,
  };
};
