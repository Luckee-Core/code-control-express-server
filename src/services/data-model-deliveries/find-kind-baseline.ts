import { listDataModelDeliveriesBySoftwareSystemRepoId } from '../../data/data-model-deliveries';
import { getDataModelProposalById } from '../../data/data-model-proposals';
import type { DataModelDelivery, DataModelDeliveryKind } from '../../model/data-model-delivery';
import type { DataModelProposal } from '../../model/data-model-proposal';
import type { CanonicalDataClient } from '../canonical-data-client';
import { isUpdatableKind } from './config';

/** The version a repo last merged for one kind, which an update of that kind starts from. */
export type KindBaseline = { proposal: DataModelProposal; delivery: DataModelDelivery };

/**
 * For an updatable kind (crud and the web page kinds): the newest version older than `proposal` whose
 * delivery of that kind is merged in this repo. Null for other kinds, or when the repo never got it.
 */
export const findKindBaseline = async (
  client: CanonicalDataClient,
  input: { repoId: string; kind: DataModelDeliveryKind; proposal: DataModelProposal; history?: DataModelDelivery[] },
): Promise<KindBaseline | null> => {
  if (!isUpdatableKind(input.kind)) return null;
  const history = input.history ?? (await listDataModelDeliveriesBySoftwareSystemRepoId(client, input.repoId));
  const merged = history.filter(
    (delivery) => delivery.status === 'merged' && (delivery.kind ?? 'model') === input.kind && delivery.proposal_id !== input.proposal.id,
  );
  let best: KindBaseline | null = null;
  for (const delivery of merged) {
    const proposal = await getDataModelProposalById(client, delivery.proposal_id);
    if (!proposal?.proposal || proposal.software_system_id !== input.proposal.software_system_id) continue;
    if (proposal.version >= input.proposal.version) continue;
    if (!best || proposal.version > best.proposal.version) best = { proposal, delivery };
  }
  return best;
};

/** DeliveryTarget.update_from for a baseline. */
export const toUpdateFrom = (baseline: KindBaseline | null): { proposal_id: string; version: number } | null =>
  baseline ? { proposal_id: baseline.proposal.id, version: baseline.proposal.version } : null;
