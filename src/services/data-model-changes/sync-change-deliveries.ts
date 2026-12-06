import { listDataModelDeliveriesByProposalId, updateDataModelDelivery, upsertDataModelDelivery } from '../../data/data-model-deliveries';
import type { DataModelDelivery, DataModelDeliveryKind } from '../../model/data-model-delivery';
import type { CanonicalDataClient } from '../canonical-data-client';
import { syncDeliveryPullRequest } from '../data-model-deliveries/sync-delivery-pull-request';

/**
 * Kinds a merged change counts as, per role: the version's models. Data access is not recorded: the
 * API tab offers it as an update from the version it last delivered (ADR 015).
 */
const RECORDED_KINDS: Record<string, DataModelDeliveryKind[]> = {
  storage: ['model'],
  express: ['model'],
  web: ['model'],
};

/**
 * Refreshes the PR state of a proposal's change deliveries. Once every one is merged, records the
 * version as delivered (kind model) with delivery_source 'change', so it becomes the next baseline and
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
    for (const kind of RECORDED_KINDS[change.role] ?? []) {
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
