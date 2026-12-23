import type { DataModelDeliveryKind } from '../../model/data-model-delivery';
import type { CodegenRole } from '../codegen';

/** A template commit between a kind's baseline and the template's default-branch head. */
export type TemplateUpdateCommit = {
  sha: string;
  /** First line of the commit message. */
  title: string;
  author: string;
  date: string | null;
  html_url: string;
};

/** A file the template update PR writes or deletes, with what main has now (null for a new file). */
export type TemplateUpdateFile = {
  kind: DataModelDeliveryKind;
  role: CodegenRole;
  path: string;
  action: 'create' | 'update' | 'delete';
  /** New content ('' for a delete). */
  content: string;
  previous_content: string | null;
};

/**
 * A file the template changed that the update leaves alone, so it can be applied by hand:
 * edited = the repo's file is neither the baseline nor the new render;
 * deleted = the repo no longer has a file the template still generates (changed);
 * removed_edited = the template no longer generates it, but the repo's copy was edited, so it is not deleted.
 */
export type TemplateUpdateFinding = {
  kind: DataModelDeliveryKind;
  path: string;
  reason: 'edited' | 'deleted' | 'removed_edited';
  /** What the baseline template rendered (null when the file is new in the template). */
  baseline_content: string | null;
  /** What the current template renders (null when it no longer generates the file). */
  target_content: string | null;
  /** The file on the default branch (null when missing). */
  current_content: string | null;
};

/** Template changes v1 does not apply: merge-mode wiring entries and migrations (never rewritten once applied). */
export type TemplateUpdateNotHandled = {
  kind: DataModelDeliveryKind;
  /** Manifest entry id (merge) or rendered path (migration). */
  id: string;
  path: string;
  reason: 'merge' | 'migration';
  message: string;
};

/**
 * One delivery kind of the repo:
 * update = the template moved since the baseline; up_to_date = baseline is the template head;
 * unavailable = no usable baseline (see reason).
 */
export type TemplateUpdateKind = {
  kind: DataModelDeliveryKind;
  role: CodegenRole;
  status: 'update' | 'up_to_date' | 'unavailable';
  reason: string | null;
  /** The latest merged delivery of this kind (its version and template commit are the baseline). */
  delivery_id: string | null;
  proposal_id: string | null;
  version: number | null;
  template_repo: string | null;
  baseline_sha: string | null;
  target_sha: string | null;
  /** Template commits after the baseline, oldest first. */
  commits: TemplateUpdateCommit[];
  files: TemplateUpdateFile[];
  findings: TemplateUpdateFinding[];
  not_handled: TemplateUpdateNotHandled[];
};

/** A template update PR Code Control opened in this repo that is still open. */
export type TemplateUpdatePullRequest = {
  number: number;
  html_url: string;
  branch: string;
  target_sha: string;
};

/** GET /api/data/template-updates/preview?software_system_repo_id= */
export type TemplateUpdatePreview = {
  software_system_repo_id: string;
  repo_name: string;
  repo_full_name: string;
  base_branch: string;
  base_sha: string;
  /** Null when the repo has no merged delivery at all (created before Code Control delivered to it). */
  template_repo: string | null;
  target_sha: string | null;
  /** Oldest baseline among the kinds being updated → target (PR title). */
  from_sha: string | null;
  kinds: TemplateUpdateKind[];
  /** Every file across kinds (what the PR changes). */
  files: TemplateUpdateFile[];
  open_pull_request: TemplateUpdatePullRequest | null;
  /** Set when the repo has nothing a template update can do, e.g. no deliveries. */
  unavailable_reason: string | null;
};

/** POST /api/data/template-updates */
export type TemplateUpdateResult = {
  software_system_repo_id: string;
  /** opened = PR opened (or the open one re-committed); recorded = nothing to change, baselines moved to the target. */
  outcome: 'opened' | 'recorded' | 'nothing';
  pr_url: string | null;
  pr_number: number | null;
  files: number;
  message: string;
};
