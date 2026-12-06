import type { DataModelDelivery } from '../../model/data-model-delivery';
import type { SoftwareSystemRepo } from '../../model/software-system-repo';
import type { SystemBuildRepoPhase } from '../../model/system-build-run-step';
import type { CodegenRole, RenderedFile, RenderFinding } from '../codegen';

/** One role's target repo and its delivery for a proposal (either may be missing). */
export type DeliveryTarget = {
  role: CodegenRole;
  repo: SoftwareSystemRepo | null;
  delivery: DataModelDelivery | null;
  /** Updatable kinds: the older version this repo merged for the kind, so this version is an update (ADR 015). */
  update_from: { proposal_id: string; version: number } | null;
  /** 'change' when this repo's CRUD is hand-written (imported): Data model changes keep it current, not this tab (ADR 016). */
  managed_by: 'change' | null;
};

/** What an update changes between the version a repo has for a kind and the approved one. */
export type DeliveryUpdate = {
  from_proposal_id: string;
  from_version: number;
  to_version: number;
  added_tables: string[];
  removed_tables: string[];
  /** Storage API update: gateway routes exposed for new tables and disabled for removed ones. */
  exposed_routes: number;
  retired_routes: number;
};

/** A file an update writes or deletes, with what main has now (null for a new file). */
export type UpdateFile = RenderedFile & { previous_content: string | null };

/** GET /api/data/data-model-deliveries/preview */
export type DeliveryPreview = {
  role: CodegenRole;
  repo_full_name: string;
  base_branch: string;
  files: Array<RenderedFile | UpdateFile>;
  findings: RenderFinding[];
  /** Template repo and commit the files were rendered with. */
  template: { repo: string; sha: string };
  /** Set when this is an update: only files that change are listed, each with its previous content. */
  update: DeliveryUpdate | null;
};

/** GET /api/data/data-model-deliveries/screenshot: the template's preview page as a PNG. */
export type DeliveryScreenshot = {
  role: CodegenRole;
  repo_full_name: string;
  base_branch: string;
  template: { repo: string; sha: string };
  /** Viewport in CSS pixels (the PNG is 2x). */
  width: number;
  height: number;
  png_base64: string;
};

/** Where one repo's delivery is now (Build all's live view). */
export type DeliveryProgressEvent = {
  role: CodegenRole;
  repo: string;
  phase: SystemBuildRepoPhase;
  files?: number | null;
  pr_url?: string | null;
  pr_number?: number | null;
  error?: string | null;
};

/** Called as each repo moves through a delivery; must not throw. */
export type DeliveryProgressListener = (event: DeliveryProgressEvent) => Promise<void>;
