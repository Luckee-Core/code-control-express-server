import { getDataModelProposalById } from '../../data/data-model-proposals';
import { getSoftwareSystemReposBySoftwareSystemId } from '../../data/software-system-repos';
import type { DataModelProposal } from '../../model/data-model-proposal';
import type { SoftwareSystemRepo } from '../../model/software-system-repo';
import type { CanonicalDataClient } from '../canonical-data-client';
import { loadDeliveryInputs, type DeliveryInputs } from '../data-model-deliveries/load-delivery-inputs';
import { computeDataModelChange, type ChangeVersion } from './compute-data-model-change';
import { findDeliveredProposal } from './find-change-baseline';
import type { DataModelChangeSet } from './types';

export type ChangeContext = {
  inputs: DeliveryInputs;
  repos: SoftwareSystemRepo[];
  baseline: DataModelProposal | null;
  baselineVersion: ChangeVersion | null;
  targetVersion: ChangeVersion;
  change: DataModelChangeSet | null;
};

/**
 * The target version, its vocabulary, the system's repos, the baseline (given, e.g. a change
 * delivery's from_proposal_id, or the delivered version) and the computed change (null without a
 * baseline). `anyStatus` loads a target that is no longer the approved version.
 */
export const loadChangeContext = async (
  client: CanonicalDataClient,
  proposalId: string,
  options: { fromProposalId?: string | null; anyStatus?: boolean } = {},
): Promise<ChangeContext> => {
  const inputs = await loadDeliveryInputs(client, proposalId, { anyStatus: options.anyStatus });
  const repos = await getSoftwareSystemReposBySoftwareSystemId(client, inputs.proposal.software_system_id);
  const baseline = options.fromProposalId
    ? await getDataModelProposalById(client, options.fromProposalId)
    : ((await findDeliveredProposal(client, inputs.proposal.software_system_id, proposalId))?.proposal ?? null);
  const targetVersion: ChangeVersion = { version: inputs.proposal.version, origin: inputs.proposal.origin, tables: inputs.content.tables };
  const baselineVersion: ChangeVersion | null = baseline?.proposal
    ? { version: baseline.version, origin: baseline.origin, tables: baseline.proposal.tables }
    : null;
  return {
    inputs,
    repos,
    baseline: baseline?.proposal ? baseline : null,
    baselineVersion,
    targetVersion,
    change: baselineVersion ? computeDataModelChange(baselineVersion, targetVersion, inputs.vocabulary) : null,
  };
};
