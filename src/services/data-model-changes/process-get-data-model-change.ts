import type { CanonicalDataClient } from '../canonical-data-client';
import { buildChangeView } from './build-change-view';
import { loadChangeContext } from './load-change-context';
import { syncChangeDeliveries } from './sync-change-deliveries';
import type { DataModelChangeView } from './types';

/**
 * The change from the delivered version to this proposal (null change when nothing is delivered),
 * with the state of any change PRs (refreshed from GitHub). A started change keeps the baseline it
 * was computed from.
 */
export const processGetDataModelChange = async (client: CanonicalDataClient, proposalId: string): Promise<DataModelChangeView> => {
  const { changes, all_merged } = await syncChangeDeliveries(client, proposalId);
  const fromProposalId = changes.find((delivery) => delivery.from_proposal_id)?.from_proposal_id ?? null;
  const context = await loadChangeContext(client, proposalId, { fromProposalId, anyStatus: true });
  return buildChangeView(client, context, changes, all_merged);
};
