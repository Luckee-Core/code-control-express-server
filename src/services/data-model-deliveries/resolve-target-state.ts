import { listDataModelDeliveriesBySoftwareSystemRepoId } from '../../data/data-model-deliveries';
import type { DataModelDelivery, DataModelDeliveryKind } from '../../model/data-model-delivery';
import type { DataModelProposal } from '../../model/data-model-proposal';
import type { CanonicalDataClient } from '../canonical-data-client';
import { findKindBaseline, toUpdateFrom, type KindBaseline } from './find-kind-baseline';
import { hasHandWrittenCrud } from './has-hand-written-crud';
import type { DeliveryTarget } from './types';

/** Shown, and returned as a 409, when the API tab is asked to deliver to a repo with hand-written data access. */
export const HAND_WRITTEN_CRUD_MESSAGE =
  'Hand-written (imported) data access: Data model changes update it, not the API tab.';

export type TargetState = {
  managed_by: DeliveryTarget['managed_by'];
  baseline: KindBaseline | null;
  update_from: DeliveryTarget['update_from'];
};

/**
 * How one repo stands for a kind: managed by Data model changes (hand-written CRUD), an update from
 * the version it merged last (ADR 015), or a first delivery.
 */
export const resolveTargetState = async (
  client: CanonicalDataClient,
  input: { repoId: string; kind: DataModelDeliveryKind; proposal: DataModelProposal; history?: DataModelDelivery[] },
): Promise<TargetState> => {
  const history = input.history ?? (await listDataModelDeliveriesBySoftwareSystemRepoId(client, input.repoId));
  if (input.kind === 'crud' && hasHandWrittenCrud(history)) {
    return { managed_by: 'change', baseline: null, update_from: null };
  }
  const baseline = await findKindBaseline(client, { ...input, history });
  return { managed_by: null, baseline, update_from: toUpdateFrom(baseline) };
};
