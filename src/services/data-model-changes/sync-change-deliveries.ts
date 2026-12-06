import {
  listDataModelDeliveriesByProposalId,
  listDataModelDeliveriesBySoftwareSystemRepoId,
  updateDataModelDelivery,
  upsertDataModelDelivery,
} from '../../data/data-model-deliveries';
import type { DataModelDelivery, DataModelDeliveryKind } from '../../model/data-model-delivery';
import type { CanonicalDataClient } from '../canonical-data-client';
import { hasHandWrittenCrud } from '../data-model-deliveries/has-hand-written-crud';
import { syncDeliveryPullRequest } from '../data-model-deliveries/sync-delivery-pull-request';

/**
 * Kinds a merged change counts as in one repo: the version's models. Data access is recorded only
 * where the CRUD is hand-written (imported), because there the change PR wrote the new tables' CRUD
 * and the API tab never updates (ADR 016). Elsewhere the API tab offers it as an update (ADR 015).
 */
export const recordedKinds = (handWrittenCrud: boolean): DataModelDeliveryKind[] =>
  handWrittenCrud ? ['model', 'crud'] : ['model'];

/**
 * Refreshes the PR state of a proposal's change deliveries. Once every one is merged, records the
 * version as delivered (kind model, plus crud in hand-written repos) with delivery_source 'change', so it becomes the next baseline and
 * the API, Dispatcher and page tabs see it. Returns the refreshed change rows.
 */
export const syncChangeDeliveries = async (
  client: CanonicalDataClient,
  proposalId: string,
  existing?: DataModelDelivery[],
): Promise<{ changes: DataModelDelivery[]; all_merged: boolean }> => {
  const all = existing ?? (await listDataModelDeliveriesByProposalId(client, proposalId));
  const opened = all.filter((delivery) => delivery.kind === 'change');
  if (opened.length === 0) return { changes: [], all_merged: false };
  const changes = await Promise.all(opened.map((delivery) => (delivery.status === 'opened' ? syncDeliveryPullRequest(client, delivery) : delivery)));
  const live = changes.filter((delivery) => delivery.status !== 'closed');
  const allMerged = live.length > 0 && live.every((delivery) => delivery.status === 'merged');
  if (!allMerged) return { changes, all_merged: false };

  for (const change of live) {
    const history = await listDataModelDeliveriesBySoftwareSystemRepoId(client, change.software_system_repo_id);
    for (const kind of recordedKinds(hasHandWrittenCrud(history))) {
      const recorded = all.find((delivery) => delivery.kind === kind && delivery.software_system_repo_id === change.software_system_repo_id);
      if (recorded?.status === 'merged') continue;
      const row =
        recorded ??
        (await upsertDataModelDelivery(client, {
          proposal_id: proposalId,
          kind,
          software_system_id: change.software_system_id,
          software_system_repo_id: change.software_system_repo_id,
          role: change.role,
          repo_full_name: change.repo_full_name,
          branch: change.branch,
          from_proposal_id: change.from_proposal_id,
        }));
      await updateDataModelDelivery(client, row.id, {
        status: 'merged',
        delivery_source: 'change',
        base_branch: change.base_branch,
        pr_number: change.pr_number,
        pr_url: change.pr_url,
        commit_sha: change.commit_sha,
        files: [],
        error: null,
      });
    }
  }
  return { changes, all_merged: true };
};
