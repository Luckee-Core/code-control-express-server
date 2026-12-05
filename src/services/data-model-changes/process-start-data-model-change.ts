import { createAgentRun, listAgentRuns, updateAgentRun } from '../../data/agent-runs';
import { listDataModelDeliveriesByProposalId, upsertDataModelDelivery } from '../../data/data-model-deliveries';
import type { SoftwareSystemRepo } from '../../model/software-system-repo';
import { parseGithubRepoUrl } from '../../utils/parse-github-repo-url';
import type { CanonicalDataClient } from '../canonical-data-client';
import { requireAnthropic } from '../agent-runs/call-agent-ai';
import { executeAgentRun } from '../agent-runs/execute-agent-run';
import { deliveryBranchName } from '../data-model-deliveries/config';
import { readRepoHead } from '../data-model-deliveries/read-repo-render-state';
import { resolveRoleRepo } from '../data-model-deliveries/resolve-role-repos';
import { buildChangeView } from './build-change-view';
import { ChangeRequestError } from './change-request-error';
import { CHANGE_ROLES } from './config';
import { loadChangeContext } from './load-change-context';
import type { DataModelChangeView } from './types';
import { validateDataModelChange } from './validate-data-model-change';

/** owner/repo from the repo URL (the name when it does not parse). */
const repoFullName = (repo: SoftwareSystemRepo): string => {
  const parsed = parseGithubRepoUrl(repo.repo_url);
  return parsed.success ? `${parsed.owner}/${parsed.repo}` : repo.name;
};

const KEEP_RUN = new Set(['draft', 'running', 'needs_review']);
const KEEP_DELIVERY = new Set(['opened', 'merged']);

/**
 * Create PRs: validates the change from the delivered version to this approved proposal, then per
 * role (storage, express, web) with a repo creates the change delivery and a model_change run and
 * starts it. Roles with a run in progress or a PR already open/merged are left alone.
 */
export const processStartDataModelChange = async (
  client: CanonicalDataClient,
  input: { proposalId: string; confirmDrops: boolean },
): Promise<DataModelChangeView> => {
  requireAnthropic();
  const existing = (await listDataModelDeliveriesByProposalId(client, input.proposalId)).filter((delivery) => delivery.kind === 'change');
  const context = await loadChangeContext(client, input.proposalId, { fromProposalId: existing.find((delivery) => delivery.from_proposal_id)?.from_proposal_id ?? null });
  const { change, baseline, baselineVersion, targetVersion, inputs } = context;
  if (!change || !baseline || !baselineVersion) throw new ChangeRequestError(409, 'Nothing is delivered yet; use Deliver to open the first PRs.');
  if (change.is_empty) throw new ChangeRequestError(409, `v${change.to_version} has the same schema as the delivered v${change.from_version}.`);
  const errors = validateDataModelChange(change, baselineVersion, targetVersion, { confirmDrops: input.confirmDrops }).filter((issue) => issue.severity === 'error');
  if (errors.length > 0) {
    throw new ChangeRequestError(400, errors.map((issue) => `${issue.table}${issue.column ? `.${issue.column}` : ''}: ${issue.message}`).join('\n'));
  }
  const storageRepo = resolveRoleRepo(context.repos, 'storage');
  if (!storageRepo) throw new ChangeRequestError(409, 'Link a storage repo first: the migration and model files come from it.');
  await readRepoHead(storageRepo);

  const started: string[] = [];
  for (const role of CHANGE_ROLES) {
    const repo = resolveRoleRepo(context.repos, role);
    if (!repo) continue;
    const current = existing.find((delivery) => delivery.software_system_repo_id === repo.id);
    if (current && KEEP_DELIVERY.has(current.status)) continue;
    if (current) {
      const [latest] = await listAgentRuns(client, { agent: 'model_change', delivery_id: current.id, limit: 1 });
      if (latest && KEEP_RUN.has(latest.status)) continue;
    }
    const delivery = await upsertDataModelDelivery(client, {
      proposal_id: inputs.proposal.id,
      kind: 'change',
      software_system_id: inputs.proposal.software_system_id,
      software_system_repo_id: repo.id,
      role,
      repo_full_name: repoFullName(repo),
      branch: deliveryBranchName('change', change.to_version),
      from_proposal_id: baseline.id,
    });
    const run = await createAgentRun(client, {
      agent: 'model_change',
      status: 'running',
      software_system_id: inputs.proposal.software_system_id,
      delivery_id: delivery.id,
      role_key: role,
      title: `Data model v${change.from_version} → v${change.to_version} (${role})`,
      input: { proposal_id: inputs.proposal.id, from_proposal_id: baseline.id, confirm_drops: input.confirmDrops, feedback: '' },
    });
    const now = new Date().toISOString();
    await updateAgentRun(client, run.id, { root_run_id: run.id, confirmed_at: now, started_at: now });
    executeAgentRun(client, run.id);
    started.push(role);
  }
  console.log('🚀 [model-change] Started', { proposalId: input.proposalId, from: change.from_version, to: change.to_version, roles: started });
  const changes = (await listDataModelDeliveriesByProposalId(client, input.proposalId)).filter((delivery) => delivery.kind === 'change');
  return buildChangeView(client, context, changes, false);
};
