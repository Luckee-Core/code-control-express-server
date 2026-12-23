import { getDataModelProposalById } from '../../data/data-model-proposals';
import type { DataModelDelivery, DataModelDeliveryKind } from '../../model/data-model-delivery';
import type { DataModelProposal } from '../../model/data-model-proposal';
import type { CanonicalDataClient } from '../canonical-data-client';
import { syncDeliveryPullRequest } from '../data-model-deliveries/sync-delivery-pull-request';
import { TEMPLATE_UPDATE_KINDS } from './config';

/** The delivery a kind's template update starts from: the repo's latest merged delivery of that kind. */
export type TemplateBaseline = { kind: DataModelDeliveryKind; delivery: DataModelDelivery; proposal: DataModelProposal | null };

/**
 * Per template-rendered kind, the latest merged delivery in the repo (highest data-model version,
 * then most recently updated). Open PRs are synced with GitHub first, so one merged there counts.
 * Kinds the repo never merged are left out.
 */
export const findTemplateBaselines = async (client: CanonicalDataClient, history: DataModelDelivery[]): Promise<TemplateBaseline[]> => {
  const synced = await Promise.all(
    history.map((delivery) => (delivery.status === 'opened' && TEMPLATE_UPDATE_KINDS.includes(delivery.kind ?? 'model') ? syncDeliveryPullRequest(client, delivery) : delivery)),
  );
  const merged = synced.filter((delivery) => delivery.status === 'merged' && TEMPLATE_UPDATE_KINDS.includes(delivery.kind ?? 'model'));
  const proposals = new Map<string, DataModelProposal | null>();
  for (const id of new Set(merged.map((delivery) => delivery.proposal_id))) {
    proposals.set(id, await getDataModelProposalById(client, id));
  }
  const baselines: TemplateBaseline[] = [];
  for (const kind of TEMPLATE_UPDATE_KINDS) {
    const candidates = merged
      .filter((delivery) => (delivery.kind ?? 'model') === kind)
      .sort((a, b) => {
        const versionA = proposals.get(a.proposal_id)?.version ?? 0;
        const versionB = proposals.get(b.proposal_id)?.version ?? 0;
        return versionB - versionA || b.updated_at.localeCompare(a.updated_at);
      });
    if (candidates[0]) baselines.push({ kind, delivery: candidates[0], proposal: proposals.get(candidates[0].proposal_id) ?? null });
  }
  return baselines;
};
