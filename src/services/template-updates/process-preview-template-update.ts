import { listDataModelDeliveriesBySoftwareSystemRepoId } from '../../data/data-model-deliveries';
import { getAllSoftwareSystemRepos } from '../../data/software-system-repos';
import type { SoftwareSystemRepo } from '../../model/software-system-repo';
import type { CanonicalDataClient } from '../canonical-data-client';
import { resolveTemplatePin, type CodegenRole, type TemplatePin } from '../codegen';
import { ProposalRequestError } from '../data-model-proposals/proposal-request-error';
import { readRepoHead, type RepoHead } from '../data-model-deliveries/read-repo-render-state';
import { listTreePaths } from '../github';
import { findTemplateBaselines } from './find-template-baselines';
import { renderKindTemplateUpdate } from './render-kind-template-update';
import { syncTemplateUpdatePullRequests } from './sync-template-update-pull-requests';
import type { TemplateUpdateFile, TemplateUpdateKind, TemplateUpdatePreview } from './types';

const NO_BASELINE =
  'No merged Code Control delivery in this repo (it was set up before Code Control delivered to it, or only imported): there is no baseline, so a template update is unavailable.';

/** The software system repo by id (404 when missing). */
export const loadSoftwareSystemRepo = async (client: CanonicalDataClient, repoId: string): Promise<SoftwareSystemRepo> => {
  const repo = (await getAllSoftwareSystemRepos(client)).find((item) => item.id === repoId);
  if (!repo) throw new ProposalRequestError(404, 'Repository not found');
  return repo;
};

/**
 * Everything a template update of one repo would do (ADR 017): per delivery kind the baseline
 * (latest merged delivery's version and template commit) against the template's head, the files
 * that change, files left alone because they were edited, and template changes not applied.
 * Merged template update PRs are recorded first (their deliveries' template_sha moves forward).
 */
export const processPreviewTemplateUpdate = async (
  client: CanonicalDataClient,
  input: { repoId: string },
): Promise<TemplateUpdatePreview & { head: RepoHead }> => {
  const repo = await loadSoftwareSystemRepo(client, input.repoId);
  const head = await readRepoHead(repo);
  const synced = await syncTemplateUpdatePullRequests(client, {
    ref: head.ref,
    history: await listDataModelDeliveriesBySoftwareSystemRepoId(client, repo.id),
  });
  const history = synced.history;
  const baselines = await findTemplateBaselines(client, history);
  const preview: TemplateUpdatePreview & { head: RepoHead } = {
    head,
    software_system_repo_id: repo.id,
    repo_name: repo.name,
    repo_full_name: head.full_name,
    base_branch: head.base_branch,
    base_sha: head.base_sha,
    template_repo: null,
    target_sha: null,
    from_sha: null,
    kinds: [],
    files: [],
    open_pull_request: synced.open,
    unavailable_reason: baselines.length === 0 ? NO_BASELINE : null,
  };
  if (baselines.length === 0) return preview;

  const paths = await listTreePaths(head.ref, head.base_sha);
  const pins = new Map<CodegenRole, Promise<TemplatePin>>();
  const kinds: TemplateUpdateKind[] = [];
  for (const baseline of baselines) {
    const role = baseline.delivery.role as CodegenRole;
    if (!pins.has(role)) pins.set(role, resolveTemplatePin(client, role));
    let target: TemplatePin;
    try {
      target = await pins.get(role)!;
    } catch (error) {
      kinds.push({
        kind: baseline.kind,
        role,
        status: 'unavailable',
        reason: error instanceof Error ? error.message : String(error),
        delivery_id: baseline.delivery.id,
        proposal_id: baseline.delivery.proposal_id,
        version: baseline.proposal?.version ?? null,
        template_repo: baseline.delivery.template_repo,
        baseline_sha: baseline.delivery.template_sha,
        target_sha: null,
        commits: [],
        files: [],
        findings: [],
        not_handled: [],
      });
      continue;
    }
    kinds.push(await renderKindTemplateUpdate({ client, baseline, history, head, paths, target }));
  }

  // One PR per repo: a path two kinds both write is taken from the first.
  const files: TemplateUpdateFile[] = [];
  for (const kind of kinds) {
    for (const file of kind.files) if (!files.some((other) => other.path === file.path)) files.push(file);
  }
  const updating = kinds.filter((kind) => kind.status === 'update');
  const oldest = [...updating].sort((a, b) => b.commits.length - a.commits.length)[0];
  const reference = oldest ?? kinds.find((kind) => kind.status === 'up_to_date');
  return {
    ...preview,
    template_repo: reference?.template_repo ?? null,
    target_sha: reference?.target_sha ?? null,
    from_sha: oldest?.baseline_sha ?? null,
    kinds,
    files,
  };
};
