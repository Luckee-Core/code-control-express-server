import { listAgentRuns } from '../../data/agent-runs';
import type { DataModelDelivery } from '../../model/data-model-delivery';
import type { CanonicalDataClient } from '../canonical-data-client';
import { readRepoHead } from '../data-model-deliveries/read-repo-render-state';
import { resolveRoleRepo } from '../data-model-deliveries/resolve-role-repos';
import { listTreePaths } from '../github';
import { changeMigrationPath } from './build-shared-files';
import { CHANGE_ROLES } from './config';
import type { ChangeContext } from './load-change-context';
import { renderChangeMigration } from './render-change-migration';
import type { DataModelChangeView } from './types';
import { validateDataModelChange } from './validate-data-model-change';

/**
 * The Changes panel view: the change, its validation (drops counted as confirmed: the panel asks),
 * the migration preview (numbered after the storage repo's migrations) and, per role, the repo, its
 * change delivery and latest run.
 */
export const buildChangeView = async (
  client: CanonicalDataClient,
  context: ChangeContext,
  changes: DataModelDelivery[],
  allMerged: boolean,
): Promise<DataModelChangeView> => {
  const { change, baselineVersion, targetVersion } = context;
  const storageRepo = resolveRoleRepo(context.repos, 'storage');
  let migration: DataModelChangeView['migration'] = null;
  if (change && !change.is_empty && storageRepo) {
    const fromDelivery = changes.find((delivery) => delivery.role === 'storage')?.files.find((file) => file.path.startsWith('migrations/'))?.path;
    const path =
      fromDelivery ??
      (await readRepoHead(storageRepo)
        .then((head) => listTreePaths(head.ref, head.base_sha))
        .then((paths) => changeMigrationPath(change, paths))
        .catch(() => changeMigrationPath(change, [])));
    const rendered = renderChangeMigration(change, path);
    migration = rendered.sql.split('\n').some((line) => line.trim() && !line.startsWith('--')) ? rendered : null;
  }
  const repos = await Promise.all(
    CHANGE_ROLES.map(async (role) => {
      const repo = resolveRoleRepo(context.repos, role);
      const delivery = repo ? (changes.find((item) => item.software_system_repo_id === repo.id) ?? null) : null;
      const [run] = delivery ? await listAgentRuns(client, { agent: 'model_change', delivery_id: delivery.id, limit: 1 }) : [];
      return { role, repo, delivery, run: run ?? null };
    }),
  );
  return {
    target: { id: context.inputs.proposal.id, version: context.inputs.proposal.version, status: context.inputs.proposal.status },
    baseline: context.baseline ? { id: context.baseline.id, version: context.baseline.version, origin: context.baseline.origin } : null,
    change,
    issues: change && baselineVersion ? validateDataModelChange(change, baselineVersion, targetVersion, { confirmDrops: true }) : [],
    migration,
    repos,
    all_merged: allMerged,
  };
};
