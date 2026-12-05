import { updateDataModelDelivery, upsertDataModelDelivery } from '../../data/data-model-deliveries';
import {
  createDataModelProposal,
  supersedeApprovedDataModelProposals,
  updateDataModelProposal,
} from '../../data/data-model-proposals';
import { getSoftwareSystemReposBySoftwareSystemId } from '../../data/software-system-repos';
import { getSoftwareSystemById } from '../../data/software-systems';
import type { DataModelDelivery, DataModelDeliveryKind } from '../../model/data-model-delivery';
import type { DataModelProposal } from '../../model/data-model-proposal';
import type { SoftwareSystemRepo } from '../../model/software-system-repo';
import type { CanonicalDataClient } from '../canonical-data-client';
import type { CodegenRole } from '../codegen';
import { deliveryBranchName } from '../data-model-deliveries/config';
import { readRepoHead, type RepoHead } from '../data-model-deliveries/read-repo-render-state';
import { resolveRoleRepo } from '../data-model-deliveries/resolve-role-repos';
import { lintProposal } from './lint-proposal';
import { loadDataModelConventions } from './load-data-model-conventions';
import { mapModelFilesToProposal } from './map-model-files-to-proposal';
import { ProposalRequestError } from './proposal-request-error';
import { readModelFiles } from './read-model-files';
import { withoutSnapshot } from './settle-stale-proposal';

/**
 * Kinds recorded as already in the repos. Model: the tables and model files exist (storage, express, web).
 * CRUD: storage and API data access exist. Web pages (layout, list, detail, dashboard) are left
 * undelivered so hand-written UIs are only changed when someone delivers those kinds on purpose.
 */
const IMPORTED_KINDS: Array<{ kind: DataModelDeliveryKind; roles: CodegenRole[] }> = [
  { kind: 'model', roles: ['storage', 'express', 'web'] },
  { kind: 'crud', roles: ['storage', 'express'] },
];

/** Rules about what model files cannot record (delete rules): unknown on an import, not missing. */
const IMPORT_SKIPPED_RULES: ReadonlySet<string> = new Set(['fk_on_delete_required']);

export type ImportDataModelProposalResult = {
  proposal: DataModelProposal;
  deliveries: DataModelDelivery[];
  /** Repo the model files were read from (owner/repo). */
  source_repo: string;
};

const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * Reads the software system's current data model from its repos' src/model files and stores it as
 * an approved version (origin import), with model/crud deliveries recorded as merged without PRs, so
 * Dispatcher, Build all and the page tabs can run. Writes nothing to any repo.
 */
export const processImportDataModelProposal = async (
  client: CanonicalDataClient,
  input: { softwareSystemId: string },
): Promise<ImportDataModelProposalResult> => {
  const system = await getSoftwareSystemById(client, input.softwareSystemId);
  if (!system) {
    throw new ProposalRequestError(404, 'Software system not found');
  }
  const repos = await getSoftwareSystemReposBySoftwareSystemId(client, system.id);

  console.log('🚀 [processImportDataModelProposal] Reading model files', { system: system.name });
  const source = await readModelFiles(repos);
  console.log('📥 [processImportDataModelProposal] Parsed', { repo: source.head.full_name, models: source.models.length });

  const conventions = await loadDataModelConventions(client);
  const sourceLabel = `${source.head.full_name}@${source.head.base_branch} (${source.head.base_sha.slice(0, 7)})`;
  const { content, notes } = mapModelFilesToProposal({ models: source.models, vocabulary: conventions.vocabulary, sourceLabel });
  if (content.tables.length === 0) {
    throw new ProposalRequestError(400, `No product tables found in the model files of ${source.head.full_name}.`);
  }
  const warnings = [...notes, ...lintProposal(content, conventions.rules, conventions.vocabulary, { skipRules: IMPORT_SKIPPED_RULES })];

  const created = await createDataModelProposal(client, {
    software_system_id: system.id,
    origin: 'import',
    context_text: `Imported from the src/model files in ${sourceLabel}.`,
    conventions_hash: conventions.context.hash,
    conventions_snapshot: conventions.context.snapshot as unknown as Record<string, unknown>,
    model: '',
  });
  const approved = await updateDataModelProposal(client, created.id, {
    status: 'approved',
    proposal: content,
    warnings,
    approved_at: new Date().toISOString(),
  });
  await supersedeApprovedDataModelProposals(client, system.id, approved.id);

  const deliveries: DataModelDelivery[] = [];
  const heads = new Map<string, RepoHead | null>(source.heads);
  const headFor = async (repo: SoftwareSystemRepo): Promise<RepoHead | null> => {
    if (!heads.has(repo.id)) {
      heads.set(repo.id, await readRepoHead(repo).catch((error: unknown) => {
        console.warn('⚠️ [processImportDataModelProposal] Could not read repo head', { repo: repo.name, error: errorMessage(error) });
        return null;
      }));
    }
    return heads.get(repo.id) ?? null;
  };

  for (const { kind, roles } of IMPORTED_KINDS) {
    for (const role of roles) {
      const repo = resolveRoleRepo(repos, role);
      if (!repo) continue;
      const head = await headFor(repo);
      const delivery = await upsertDataModelDelivery(client, {
        proposal_id: approved.id,
        kind,
        software_system_id: system.id,
        software_system_repo_id: repo.id,
        role,
        repo_full_name: head?.full_name ?? repo.name,
        branch: deliveryBranchName(kind, approved.version),
      });
      const merged = await updateDataModelDelivery(client, delivery.id, {
        status: 'merged',
        delivery_source: 'import',
        base_branch: head?.base_branch ?? '',
        commit_sha: head?.base_sha ?? '',
        files: [],
        error: null,
      });
      deliveries.push(merged ?? delivery);
    }
  }

  console.log('✅ [processImportDataModelProposal] Imported', {
    proposal: approved.id,
    version: approved.version,
    tables: content.tables.length,
    warnings: warnings.length,
    deliveries: deliveries.length,
  });
  return { proposal: withoutSnapshot(approved), deliveries, source_repo: source.head.full_name };
};
