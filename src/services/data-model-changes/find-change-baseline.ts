import { getDataModelProposalById } from '../../data/data-model-proposals';
import { listDataModelDeliveriesBySoftwareSystemRepoId } from '../../data/data-model-deliveries';
import { getSoftwareSystemReposBySoftwareSystemId } from '../../data/software-system-repos';
import type { DataModelDelivery } from '../../model/data-model-delivery';
import type { DataModelProposal } from '../../model/data-model-proposal';
import type { CanonicalDataClient } from '../canonical-data-client';
import { resolveRoleRepo } from '../data-model-deliveries/resolve-role-repos';
import { syncDeliveryPullRequest } from '../data-model-deliveries/sync-delivery-pull-request';
import type { DeliveredSchema } from '../data-model-proposals/types';
import { syncChangeDeliveries } from './sync-change-deliveries';

export type DeliveredProposal = { proposal: DataModelProposal; delivery: DataModelDelivery };

/**
 * The version that is in the repos today: the proposal of the newest merged `model` delivery to the
 * system's storage repo (imported, codegen PR or change), skipping `excludeProposalId`. Open codegen
 * PRs (and change PRs) are synced first so a PR merged on GitHub counts. Null when nothing is delivered.
 */
export const findDeliveredProposal = async (
  client: CanonicalDataClient,
  softwareSystemId: string,
  excludeProposalId?: string,
): Promise<DeliveredProposal | null> => {
  const repos = await getSoftwareSystemReposBySoftwareSystemId(client, softwareSystemId);
  const storage = resolveRoleRepo(repos, 'storage');
  if (!storage) return null;
  // Change PRs merged on GitHub record their version's model rows when synced.
  const all = await listDataModelDeliveriesBySoftwareSystemRepoId(client, storage.id);
  const openChanges = new Set(all.filter((delivery) => delivery.kind === 'change' && delivery.status === 'opened' && delivery.proposal_id !== excludeProposalId).map((delivery) => delivery.proposal_id));
  for (const proposalId of openChanges) await syncChangeDeliveries(client, proposalId);
  const listed = openChanges.size > 0 ? await listDataModelDeliveriesBySoftwareSystemRepoId(client, storage.id) : all;
  const history = listed.filter(
    (delivery) => (delivery.kind ?? 'model') === 'model' && delivery.proposal_id !== excludeProposalId,
  );
  for (const candidate of history) {
    const delivery = candidate.status === 'opened' && candidate.pr_number ? await syncDeliveryPullRequest(client, candidate) : candidate;
    if (delivery.status !== 'merged') continue;
    const proposal = await getDataModelProposalById(client, delivery.proposal_id);
    if (proposal?.proposal) return { proposal, delivery };
  }
  return null;
};

/** Table → column names of a delivered version, for the revise prompt. */
export const toDeliveredSchema = ({ proposal }: DeliveredProposal): DeliveredSchema => ({
  version: proposal.version,
  tables: (proposal.proposal?.tables ?? []).map((table) => ({
    name: table.name,
    columns: table.columns.map((column) => column.name),
  })),
});
