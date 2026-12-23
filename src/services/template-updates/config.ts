import type { DataModelDeliveryKind } from '../../model/data-model-delivery';

/** Kinds whose files are rendered from templates (change PRs are agent-written, so they have no template baseline). */
export const TEMPLATE_UPDATE_KINDS: DataModelDeliveryKind[] = ['model', 'crud', 'layout', 'list', 'detail', 'dashboard', 'dispatcher'];

/** Every template update PR's branch starts with this (merged ones are found by it). */
export const TEMPLATE_UPDATE_BRANCH_PREFIX = 'code-control/template-update-';

/** Branch of the template update PR to one template commit. */
export const templateUpdateBranchName = (targetSha: string): string => `${TEMPLATE_UPDATE_BRANCH_PREFIX}${targetSha.slice(0, 7)}`;

/** Applied migrations are never rewritten: a template change to one is reported, not applied. */
export const isMigrationPath = (path: string): boolean => /(^|\/)migrations\/[^/]+\.sql$/.test(path);

export const shortSha = (sha: string | null | undefined): string => (sha ? sha.slice(0, 7) : '?');

/**
 * Machine-readable record in the PR body: when the PR is merged, each listed delivery's
 * template_sha moves to `target_sha`, so the next template update starts from there (ADR 017).
 */
export type TemplateUpdateMarker = {
  template_repo: string;
  target_sha: string;
  deliveries: Array<{ kind: DataModelDeliveryKind; delivery_id: string }>;
};

const MARKER = /<!-- code-control:template-update (\{.*?\}) -->/s;

export const formatTemplateUpdateMarker = (marker: TemplateUpdateMarker): string => `<!-- code-control:template-update ${JSON.stringify(marker)} -->`;

/** The marker in a PR body, or null. */
export const parseTemplateUpdateMarker = (body: string): TemplateUpdateMarker | null => {
  const match = MARKER.exec(body);
  if (!match) return null;
  try {
    const value = JSON.parse(match[1]) as TemplateUpdateMarker;
    if (typeof value.template_repo !== 'string' || typeof value.target_sha !== 'string' || !Array.isArray(value.deliveries)) return null;
    return value;
  } catch {
    return null;
  }
};
