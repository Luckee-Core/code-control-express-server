import { getSoftwareSystemReposBySoftwareSystemId } from '../../data/software-system-repos';
import type { DataModelDeliveryKind } from '../../model/data-model-delivery';
import type { CanonicalDataClient } from '../canonical-data-client';
import type { CodegenRole } from '../codegen';
import { ProposalRequestError } from '../data-model-proposals/proposal-request-error';
import { loadDeliveryInputs } from './load-delivery-inputs';
import { readRepoHead } from './read-repo-render-state';
import { renderDeliveryFiles } from './render-delivery-files';
import { renderUpdateFiles } from './render-update-files';
import { resolveRoleRepo } from './resolve-role-repos';
import { HAND_WRITTEN_CRUD_MESSAGE, resolveTargetState } from './resolve-target-state';
import type { DeliveryPreview } from './types';

/**
 * Renders the files a delivery of `kind` would write to one role's repo, against its current
 * default branch, plus convention findings. For an update (the repo merged an older version of
 * this kind) only the files that change are returned, with their current content. Writes nothing.
 */
export const processPreviewDataModelDelivery = async (
  client: CanonicalDataClient,
  input: { proposalId: string; role: CodegenRole; kind: DataModelDeliveryKind },
): Promise<DeliveryPreview> => {
  const inputs = await loadDeliveryInputs(client, input.proposalId);
  const repos = await getSoftwareSystemReposBySoftwareSystemId(client, inputs.proposal.software_system_id);
  const repo = resolveRoleRepo(repos, input.role);
  if (!repo) {
    throw new ProposalRequestError(409, `This project has no ${input.role} repo yet`);
  }
  const state = await resolveTargetState(client, { repoId: repo.id, kind: input.kind, proposal: inputs.proposal });
  if (state.managed_by === 'change') {
    throw new ProposalRequestError(409, HAND_WRITTEN_CRUD_MESSAGE);
  }
  const head = await readRepoHead(repo);
  const baseline = state.baseline;
  if (baseline) {
    // An update: only what changes against main, with each file's current content for the diff.
    const { files, findings, template, update } = await renderUpdateFiles({ client, kind: input.kind, role: input.role, inputs, head, baseline });
    return { role: input.role, repo_full_name: head.full_name, base_branch: head.base_branch, files, findings, template, update };
  }
  const { files, findings, template } = await renderDeliveryFiles({ client, kind: input.kind, role: input.role, inputs, head });
  return { role: input.role, repo_full_name: head.full_name, base_branch: head.base_branch, files, findings, template, update: null };
};
