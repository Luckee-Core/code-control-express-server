import {
  listDataModelDeliveriesByProposalId,
  listDataModelDeliveriesBySoftwareSystemRepoId,
  updateDataModelDelivery,
  upsertDataModelDelivery,
} from '../../data/data-model-deliveries';
import { getSoftwareSystemReposBySoftwareSystemId } from '../../data/software-system-repos';
import { getSoftwareSystemById } from '../../data/software-systems';
import type { DataModelDelivery, DataModelDeliveryKind } from '../../model/data-model-delivery';
import type { SoftwareSystemRepo } from '../../model/software-system-repo';
import { parseGithubRepoUrl } from '../../utils/parse-github-repo-url';
import type { CanonicalDataClient } from '../canonical-data-client';
import { crudRouteEndpoints, type CodegenRole } from '../codegen';
import {
  commitFilesToBranch,
  createPullRequest,
  deleteBranch,
  findOpenPullRequest,
  getFileText,
  listTreePaths,
  mergePullRequest,
  updatePullRequestBody,
} from '../github';
import { ProposalRequestError } from '../data-model-proposals/proposal-request-error';
import { buildPullRequestBody } from './build-pull-request-body';
import { publishPreviewImage } from './publish-preview-image';
import { deliveryBranchName, deliveryRolesForKind, isRedeliverableKind } from './config';
import { findKindBaseline } from './find-kind-baseline';
import { hasHandWrittenCrud } from './has-hand-written-crud';
import { renderUpdateFiles } from './render-update-files';
import { loadDeliveryInputs, type DeliveryInputs } from './load-delivery-inputs';
import { readRepoHead } from './read-repo-render-state';
import { renderDeliveryFiles } from './render-delivery-files';
import { ensureGatewayRepoLinked, markDispatcherDelivered, resolveDispatcherPlan } from './resolve-dispatcher-plan';
import { resolveRoleRepo } from './resolve-role-repos';
import { HAND_WRITTEN_CRUD_MESSAGE, resolveTargetState } from './resolve-target-state';
import { syncDeliveryPullRequest } from './sync-delivery-pull-request';
import type { DeliveryProgressEvent, DeliveryProgressListener, DeliveryTarget, DeliveryUpdate } from './types';

const UPDATE_LABEL: Partial<Record<DataModelDeliveryKind, string>> = {
  crud: 'Data access',
  layout: 'App layout',
  list: 'List pages',
  detail: 'Detail pages',
  dashboard: 'Dashboard',
};

const describeUpdate = (update: DeliveryUpdate): string => {
  const parts = [
    update.added_tables.length > 0 ? `+${update.added_tables.length} table${update.added_tables.length === 1 ? '' : 's'}` : '',
    update.removed_tables.length > 0 ? `-${update.removed_tables.length} table${update.removed_tables.length === 1 ? '' : 's'}` : '',
  ].filter(Boolean);
  return parts.length > 0 ? ` (${parts.join(', ')})` : '';
};

/** The top of an update PR's body: versions, tables added and removed, and file counts. */
const buildUpdateSummary = (update: DeliveryUpdate, files: Array<{ action: string }>): string => {
  const count = (action: string) => files.filter((file) => file.action === action).length;
  return [
    `## Update from data model v${update.from_version} to v${update.to_version}`,
    '',
    `Regenerated from the templates and compared with the default branch: ${count('create')} added, ${count('update')} changed, ${count('delete')} deleted.`,
    update.added_tables.length > 0 ? `- Tables added: ${update.added_tables.map((name) => `\`${name}\``).join(', ')}` : '',
    update.removed_tables.length > 0
      ? `- Tables removed: ${update.removed_tables.map((name) => `\`${name}\``).join(', ')} (their generated files are deleted and their wiring removed)`
      : '',
    update.exposed_routes > 0 || update.retired_routes > 0
      ? `- Gateway: ${update.exposed_routes} API route(s) exposed, ${update.retired_routes} disabled (dispatcher_exposed_endpoints migration). Run storage migrations after merging.`
      : '',
  ]
    .filter((line, index) => index < 3 || line)
    .join('\n');
};

const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** owner/repo from the repo URL (falls back to the repo name). */
const repoFullName = (repo: SoftwareSystemRepo): string => {
  const parsed = parseGithubRepoUrl(repo.repo_url);
  return parsed.success ? `${parsed.owner}/${parsed.repo}` : repo.name;
};

type ReportPhase = (phase: DeliveryProgressEvent['phase'], extra?: Omit<DeliveryProgressEvent, 'role' | 'repo' | 'phase'>) => Promise<void>;

/** The finished delivery as a progress phase: merged, PR left open, or failed. */
const finalProgress = (delivery: DataModelDelivery): Omit<DeliveryProgressEvent, 'role' | 'repo'> => ({
  phase: delivery.status === 'merged' ? 'merged' : delivery.status === 'opened' || delivery.status === 'pending' ? 'open' : 'failed',
  files: delivery.files?.length ?? null,
  pr_url: delivery.pr_url || null,
  pr_number: delivery.pr_number,
  error: delivery.status === 'merged' ? null : delivery.error,
});

/**
 * Renders, commits and opens (or updates) the PR for one repo. Failures are stored on the
 * delivery row instead of thrown, so one repo never blocks the others.
 */
const deliverToRepo = async (
  client: CanonicalDataClient,
  inputs: DeliveryInputs,
  role: CodegenRole,
  repo: SoftwareSystemRepo,
  autoMerge: boolean,
  kind: DataModelDeliveryKind,
  report: ReportPhase,
): Promise<DataModelDelivery> => {
  const { proposal, content } = inputs;
  const branch = deliveryBranchName(kind, proposal.version);
  const delivery = await upsertDataModelDelivery(client, {
    proposal_id: proposal.id,
    kind,
    software_system_id: proposal.software_system_id,
    software_system_repo_id: repo.id,
    role,
    repo_full_name: repoFullName(repo),
    branch,
  });

  if ((delivery.kind ?? 'model') !== kind) {
    // Storage before migration 105 ignores `kind` and would overwrite the model delivery row.
    throw new ProposalRequestError(
      409,
      'Studio storage is older than migration 105 (delivery kinds). Pull code-generator-storage-server on the studio, run `npm run db:apply-migrations -- 105` and restart storage, then try again.',
    );
  }

  const fail = async (error: string): Promise<DataModelDelivery> =>
    (await updateDataModelDelivery(client, delivery.id, { status: 'failed', error })) ?? delivery;

  try {
    const history = await listDataModelDeliveriesBySoftwareSystemRepoId(client, repo.id);
    if (kind === 'crud') {
      // CRUD files import the models, so this version's model PR must be merged in this repo first.
      const model = history.find((item) => item.proposal_id === proposal.id && (item.kind ?? 'model') === 'model');
      const synced = model ? await syncDeliveryPullRequest(client, model) : null;
      if (synced?.status !== 'merged') {
        return fail(`Merge the data model PR for ${repo.name} first (Data model tab). The API files import those models.`);
      }
    }
    if (kind === 'dispatcher') {
      // Every file names repos, ports and spawn folders: the plan must be complete first.
      const problems = inputs.dispatcher?.problems ?? [];
      if (problems.length > 0) return fail(problems.join(' '));
      if (role === 'storage') {
        // The catalog seed takes the next migration number: the model PR's migrations must be on main first.
        const model = history.find((item) => item.proposal_id === proposal.id && (item.kind ?? 'model') === 'model');
        const synced = model ? await syncDeliveryPullRequest(client, model) : null;
        if (synced?.status !== 'merged') {
          return fail(`Merge the data model PR for ${repo.name} first (Data model tab). The catalog seed migration is numbered after its migrations.`);
        }
      }
    }
    if (kind === 'list' || kind === 'detail' || kind === 'dashboard') {
      // Page kinds call the API thunks and dumps and live in the layout's shell: the API and layout PRs come first.
      // The dashboard links to list and detail pages only where they exist, so those PRs are optional.
      const required: Array<{ kind: DataModelDeliveryKind; tab: string; why: string }> = [
        { kind: 'crud', tab: 'API', why: 'The pages load and save rows with its thunks and dumps.' },
        { kind: 'layout', tab: 'Layout', why: 'The pages live in its (app) route group and use its sidebar, breadcrumbs and routes.' },
      ];
      for (const need of required) {
        const prior = history.find((item) => item.proposal_id === proposal.id && (item.kind ?? 'model') === need.kind);
        const synced = prior ? await syncDeliveryPullRequest(client, prior) : null;
        if (synced?.status !== 'merged') {
          return fail(`Merge the ${need.tab} PR for ${repo.name} first (${need.tab} tab). ${need.why}`);
        }
      }
    }
    const merged =
      kind === 'model'
        ? history.find((item) => item.status === 'merged' && item.proposal_id !== proposal.id && (item.kind ?? 'model') === 'model')
        : undefined;
    if (merged) {
      return fail(
        `${repo.name} already merged an earlier data-model version (${merged.branch}). Open Changes on the Data model tab to create change PRs (migration + code updates) instead.`,
      );
    }

    const baseline = await findKindBaseline(client, { repoId: repo.id, kind, proposal, history });
    const snapshot = await readRepoHead(repo);
    if (kind === 'crud') {
      // CRUD files import the models: every table's model file must already be on the default branch.
      const paths = await listTreePaths(snapshot.ref, snapshot.base_sha);
      const missing = content.tables.filter((table) => !paths.has(`src/model/${table.entity}/index.ts`));
      if (missing.length > 0) {
        return fail(
          `${repo.name} ${snapshot.base_branch} is missing ${missing.length} model file(s) (e.g. src/model/${missing[0].entity}/index.ts). Merge the data model PR first (Data model tab).`,
        );
      }
    }
    await report('rendering');
    const rendered = baseline
      ? await renderUpdateFiles({ client, kind, role, inputs, head: snapshot, baseline })
      : { ...(await renderDeliveryFiles({ client, kind, role, inputs, head: snapshot })), update: null };
    const { files, findings, template, preview, update } = rendered;
    if (update && files.length === 0) {
      // Nothing in this repo differs from what v(from) generated: this version of the kind is already in place.
      console.log('⏭️ [data-model-deliveries] Update changes nothing', { repo: repo.name, kind, from: update.from_version });
      return (
        (await updateDataModelDelivery(client, delivery.id, {
          status: 'merged',
          base_branch: snapshot.base_branch,
          commit_sha: snapshot.base_sha,
          files: [],
          error: `Nothing to change: ${repo.name} already matches v${update.to_version} (updated from v${update.from_version}).`,
          template_repo: template.repo,
          template_sha: template.sha,
        })) ?? delivery
      );
    }
    const errors = findings.filter((finding) => finding.severity === 'error');
    if (errors.length > 0) {
      return fail(`Rendered files break ${errors.length} MUST/NEVER rules: ${errors.map((finding) => `${finding.path} (${finding.convention_key})`).join('; ')}`);
    }

    const title =
      kind === 'model'
        ? `Data model v${proposal.version}: ${content.tables.length} tables`
        : kind === 'crud'
          ? `Data access v${proposal.version}: CRUD for ${content.tables.length} tables`
          : kind === 'list'
            ? `List pages v${proposal.version}: tables, search and filters`
            : kind === 'detail'
              ? `Detail pages v${proposal.version}: summary, edit and related tabs`
            : kind === 'dashboard'
              ? `Dashboard v${proposal.version}: table summaries and recent activity`
            : kind === 'dispatcher'
              ? `Project dispatcher v${proposal.version}: ${role === 'gateway' ? `register ${inputs.dispatcher?.project_id ?? 'the project'} on the main gateway` : role === 'storage' ? 'exposed endpoint catalog seed' : role === 'dispatcher-web' ? 'dispatcher web' : 'loopback dispatcher for storage and API'}`
            : `App layout v${proposal.version}: sidebar, breadcrumbs and routes`;
    const prTitle = update ? `${UPDATE_LABEL[kind] ?? kind} update v${update.from_version} → v${update.to_version}${describeUpdate(update)}` : title;
    await report('committing', { files: files.length });
    console.log('🚀 [data-model-deliveries] Committing', { repo: snapshot.full_name, branch, files: files.length });
    const commitSha = await commitFilesToBranch({
      ref: snapshot.ref,
      baseSha: snapshot.base_sha,
      branch,
      message: `${prTitle}\n\nGenerated by Code Control from approved data model v${proposal.version}.`,
      files: files.map((file) => ({ path: file.path, content: file.action === 'delete' ? null : file.content })),
    });

    await report('opening_pr', { files: files.length });
    // Screenshot of the template's preview page (layout), linked from the PR body.
    const previewImageUrl = await publishPreviewImage({
      ref: snapshot.ref,
      preview,
      role,
      name: `${kind}-v${proposal.version}`,
      commitSha,
    });
    const generatedBody = buildPullRequestBody({ kind, proposal, content, role, files, previewImageUrl, dispatcher: inputs.dispatcher ?? null });
    const body = update ? `${buildUpdateSummary(update, files)}\n\n${generatedBody}` : generatedBody;
    const existing = await findOpenPullRequest(snapshot.ref, branch);
    if (existing && previewImageUrl) {
      // Re-render: refresh the body so the screenshot matches the new commit.
      await updatePullRequestBody(snapshot.ref, existing.number, body).catch((error: unknown) =>
        console.warn('⚠️ [data-model-deliveries] Could not update PR body', { pr: existing.number, error: errorMessage(error) }),
      );
    }
    const pullRequest =
      existing ??
      (await createPullRequest({
        ref: snapshot.ref,
        head: branch,
        base: snapshot.base_branch,
        title: prTitle,
        body,
      }));
    console.log('✅ [data-model-deliveries] PR ready', { repo: snapshot.full_name, pr: pullRequest.html_url });

    // Rule errors already stopped delivery above, so a PR reaching here passed every MUST/NEVER check.
    let status: DataModelDelivery['status'] = 'opened';
    let note: string | null = null;
    // An update is opened for review only: it is merged by hand (ADR 015).
    if (autoMerge && !update) {
      await report('merging', { files: files.length, pr_url: pullRequest.html_url, pr_number: pullRequest.number });
      const merged = await mergePullRequest({ ref: snapshot.ref, number: pullRequest.number, title: prTitle });
      if (merged.ok) {
        status = 'merged';
        await deleteBranch(snapshot.ref, branch);
        console.log('✅ [data-model-deliveries] Auto-merged', { repo: snapshot.full_name, pr: pullRequest.number });
      } else {
        note = `Auto-merge did not go through, so the PR is still open: ${merged.error}`;
        console.warn('⚠️ [data-model-deliveries] Auto-merge failed', { repo: snapshot.full_name, error: merged.error });
      }
    }

    return (
      (await updateDataModelDelivery(client, delivery.id, {
        base_branch: snapshot.base_branch,
        commit_sha: commitSha,
        pr_number: pullRequest.number,
        pr_url: pullRequest.html_url,
        status,
        files: files.map((file) => ({ path: file.path, action: file.action })),
        error: note,
        template_repo: template.repo,
        template_sha: template.sha,
        convergence: null,
        convergence_detail: null,
        convergence_checked_at: null,
      })) ?? delivery
    );
  } catch (error) {
    console.error('❌ [data-model-deliveries] Delivery failed', { repo: repo.name, error: errorMessage(error) });
    return fail(errorMessage(error));
  }
};

/** A merged layout / page delivery is stale when rendering against the repo today would change a file's content. */
const hasNewFiles = async (
  client: CanonicalDataClient,
  inputs: DeliveryInputs,
  kind: DataModelDeliveryKind,
  role: CodegenRole,
  repo: SoftwareSystemRepo,
): Promise<boolean> => {
  try {
    const head = await readRepoHead(repo);
    const { files } = await renderDeliveryFiles({ client, kind, role, inputs, head });
    // Overwritten files come back as updates even when identical: only a real difference counts.
    const changed = await Promise.all(
      files.map(async (file) => file.action === 'create' || (await getFileText(head.ref, file.path, head.base_sha)) !== file.content),
    );
    return changed.some(Boolean);
  } catch (error) {
    console.warn('⚠️ [data-model-deliveries] Re-render check failed', { repo: repo.name, kind, error: errorMessage(error) });
    return false;
  }
};

/**
 * Delivers one kind (model files, the CRUD layer or the web app layout) of the approved data model to each requested role's repo
 * (default: storage, express, web; layout: web only) as one PR per repo, optionally squash-merging each one. Roles without a repo come back
 * with a null delivery; repos whose PR for this version is already merged are skipped unchanged.
 */
export const processDeliverDataModel = async (
  client: CanonicalDataClient,
  input: { proposalId: string; roles?: CodegenRole[]; autoMerge?: boolean; kind: DataModelDeliveryKind; onProgress?: DeliveryProgressListener },
): Promise<DeliveryTarget[]> => {
  const inputs = await loadDeliveryInputs(client, input.proposalId);
  let [repos, existing] = await Promise.all([
    getSoftwareSystemReposBySoftwareSystemId(client, inputs.proposal.software_system_id),
    listDataModelDeliveriesByProposalId(client, input.proposalId),
  ]);
  if (input.kind === 'dispatcher') {
    // The main gateway repo is shared: tag it on this system so its PR has a target row.
    const system = await getSoftwareSystemById(client, inputs.proposal.software_system_id);
    if (system) repos = await ensureGatewayRepoLinked(client, system, repos);
    const plan = await resolveDispatcherPlan(client, inputs.proposal.software_system_id);
    // Every table's generated API routes are exposed too, so the PR body lists what the seed writes (ADR 015).
    inputs.dispatcher = { ...plan, endpoints: [...plan.endpoints, ...crudRouteEndpoints(plan.project_id, plan.service_ids.api, inputs.content.tables)] };
    // Record the delivery so later API updates add route-exposure migrations for new tables.
    if (inputs.dispatcher.problems.length === 0) await markDispatcherDelivered(client, inputs.proposal.software_system_id, inputs.dispatcher);
  }
  const roles = deliveryRolesForKind(input.kind).filter((role) => !input.roles || input.roles.includes(role));
  const onProgress = input.onProgress;
  const reporter =
    (role: CodegenRole, repo: SoftwareSystemRepo): ReportPhase =>
    async (phase, extra) => {
      if (onProgress) await onProgress({ role, repo: repo.name, phase, ...extra });
    };
  for (const role of roles) {
    const repo = resolveRoleRepo(repos, role);
    if (repo) await reporter(role, repo)('queued');
  }
  const deliver = async (role: CodegenRole, repo: SoftwareSystemRepo): Promise<DataModelDelivery> => {
    const report = reporter(role, repo);
    const delivery = await deliverToRepo(client, inputs, role, repo, input.autoMerge === true, input.kind, report);
    const { phase, ...extra } = finalProgress(delivery);
    await report(phase, extra);
    return delivery;
  };

  const target = async (role: CodegenRole, repo: SoftwareSystemRepo | null, delivery: DataModelDelivery | null): Promise<DeliveryTarget> => {
    const state = repo ? await resolveTargetState(client, { repoId: repo.id, kind: input.kind, proposal: inputs.proposal }) : null;
    return { role, repo, delivery, update_from: state?.update_from ?? null, managed_by: state?.managed_by ?? null };
  };

  const targets: DeliveryTarget[] = [];
  for (const role of roles) {
    const repo = resolveRoleRepo(repos, role);
    if (!repo) {
      targets.push(await target(role, repo, null));
      continue;
    }
    await reporter(role, repo)('checking');
    // A PR merged (or closed) on GitHub since we last looked counts too.
    const current = existing.find((item) => item.software_system_repo_id === repo.id && (item.kind ?? 'model') === input.kind);
    const synced = current ? await syncDeliveryPullRequest(client, current) : null;
    const merged = synced?.status === 'merged' ? synced : null;
    if (merged && isRedeliverableKind(input.kind) && (await hasNewFiles(client, inputs, input.kind, role, repo))) {
      // Layout and list pages grow with the repo (routes, links and pages for new tables): deliver again.
      targets.push(await target(role, repo, await deliver(role, repo)));
      continue;
    }
    if (!merged && input.kind === 'crud' && hasHandWrittenCrud(await listDataModelDeliveriesBySoftwareSystemRepoId(client, repo.id))) {
      // Hand-written (imported) data access: Data model changes write and record its CRUD (ADR 016).
      if (input.roles?.length === 1) throw new ProposalRequestError(409, HAND_WRITTEN_CRUD_MESSAGE);
      console.log('⏭️ [data-model-deliveries] Hand-written CRUD, skipping', { repo: repo.name });
      await reporter(role, repo)('unchanged', { files: null, pr_url: null, pr_number: null });
      targets.push(await target(role, repo, null));
      continue;
    }
    if (merged) {
      console.log('⏭️ [data-model-deliveries] Already merged, skipping', { repo: repo.name, pr: merged.pr_number });
      await reporter(role, repo)('unchanged', { files: merged.files?.length ?? null, pr_url: merged.pr_url || null, pr_number: merged.pr_number });
      targets.push(await target(role, repo, merged));
      continue;
    }
    targets.push(await target(role, repo, await deliver(role, repo)));
  }
  return targets;
};
