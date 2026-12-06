import { listDataModelDeliveriesByProposalId } from '../../data/data-model-deliveries';
import { getDataModelProposalById } from '../../data/data-model-proposals';
import { getSoftwareSystemReposBySoftwareSystemId } from '../../data/software-system-repos';
import { getSoftwareSystemById } from '../../data/software-systems';
import type { DataModelDeliveryKind } from '../../model/data-model-delivery';
import type { CanonicalDataClient } from '../canonical-data-client';
import { ProposalRequestError } from '../data-model-proposals/proposal-request-error';
import { deliveryRolesForKind } from './config';
import { ensureGatewayRepoLinked } from './resolve-dispatcher-plan';
import { resolveRoleRepo } from './resolve-role-repos';
import { resolveTargetState } from './resolve-target-state';
import { syncChangeDeliveries } from '../data-model-changes/sync-change-deliveries';
import { syncDeliveryPullRequest } from './sync-delivery-pull-request';
import type { DeliveryTarget } from './types';

/**
 * For each role the kind delivers to (storage, express, web; layout: web): the project's repo for it and the delivery of
 * `kind` already made for this proposal, if any (PR state refreshed from GitHub).
 */
export const processListDataModelDeliveries = async (
  client: CanonicalDataClient,
  proposalId: string,
  kind: DataModelDeliveryKind,
): Promise<DeliveryTarget[]> => {
  const proposal = await getDataModelProposalById(client, proposalId);
  if (!proposal) {
    throw new ProposalRequestError(404, 'Proposal not found');
  }
  let [repos, stored] = await Promise.all([
    getSoftwareSystemReposBySoftwareSystemId(client, proposal.software_system_id),
    listDataModelDeliveriesByProposalId(client, proposalId),
  ]);
  if (kind === 'dispatcher') {
    const system = await getSoftwareSystemById(client, proposal.software_system_id);
    if (system) repos = await ensureGatewayRepoLinked(client, system, repos);
  }
  // A merged change records this version's model/crud rows; sync it first so they show as delivered.
  if ((kind === 'model' || kind === 'crud') && stored.some((delivery) => delivery.kind === 'change')) {
    await syncChangeDeliveries(client, proposalId, stored);
    stored = await listDataModelDeliveriesByProposalId(client, proposalId);
  }
  // Pick up PRs merged or closed on GitHub so the panel never offers to re-open them.
  const deliveries = await Promise.all(
    stored.filter((delivery) => (delivery.kind ?? 'model') === kind).map((delivery) => syncDeliveryPullRequest(client, delivery)),
  );
  return Promise.all(
    deliveryRolesForKind(kind).map(async (role) => {
      const repo = resolveRoleRepo(repos, role);
      const delivery = deliveries.find((item) => item.role === role && (!repo || item.software_system_repo_id === repo.id)) ?? null;
      const state = repo ? await resolveTargetState(client, { repoId: repo.id, kind, proposal }) : null;
      return { role, repo, delivery, update_from: state?.update_from ?? null, managed_by: state?.managed_by ?? null };
    }),
  );
};
