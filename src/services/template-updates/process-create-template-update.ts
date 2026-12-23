import { updateDataModelDelivery } from '../../data/data-model-deliveries';
import type { CanonicalDataClient } from '../canonical-data-client';
import { commitFilesToBranch, createPullRequest, findOpenPullRequest, updatePullRequestBody } from '../github';
import { ProposalRequestError } from '../data-model-proposals/proposal-request-error';
import { buildTemplateUpdatePrBody, templateUpdateTitle } from './build-template-update-pr-body';
import { shortSha, templateUpdateBranchName, type TemplateUpdateMarker } from './config';
import { processPreviewTemplateUpdate } from './process-preview-template-update';
import type { TemplateUpdateResult } from './types';

/**
 * Opens the template update PR for one repo (ADR 017): re-computes the preview against the default
 * branch, commits its files on `code-control/template-update-<target>` and opens the PR (or
 * re-commits the open one for the same target). Never merged here. When nothing changes, the
 * kinds' baselines move to the target right away ("recorded").
 */
export const processCreateTemplateUpdate = async (
  client: CanonicalDataClient,
  input: { repoId: string },
): Promise<TemplateUpdateResult> => {
  const preview = await processPreviewTemplateUpdate(client, input);
  const base = { software_system_repo_id: preview.software_system_repo_id, pr_url: null, pr_number: null, files: 0 };
  if (preview.unavailable_reason) throw new ProposalRequestError(409, preview.unavailable_reason);
  const updating = preview.kinds.filter((kind) => kind.status === 'update');
  if (updating.length === 0 || !preview.target_sha || !preview.template_repo) {
    return { ...base, outcome: 'nothing', message: `${preview.repo_name} is already on the template head for every kind it can update.` };
  }
  const target = preview.target_sha;

  if (preview.files.length === 0) {
    // Nothing to write (all files already match, or only edited ones changed): record the new baseline now.
    for (const kind of updating) {
      if (kind.delivery_id) await updateDataModelDelivery(client, kind.delivery_id, { template_sha: target });
    }
    console.log('⏭️ [template-updates] Nothing to change, baselines recorded', { repo: preview.repo_full_name, to: shortSha(target) });
    return {
      ...base,
      outcome: 'recorded',
      message: `Nothing to change in ${preview.repo_name}; recorded ${shortSha(target)} as the template baseline for ${updating.length} kind(s).`,
    };
  }

  const head = preview.head;
  const branch = templateUpdateBranchName(target);
  const title = templateUpdateTitle(preview);
  const marker: TemplateUpdateMarker = {
    template_repo: preview.template_repo,
    target_sha: target,
    deliveries: updating.flatMap((kind) => (kind.delivery_id ? [{ kind: kind.kind, delivery_id: kind.delivery_id }] : [])),
  };
  const body = buildTemplateUpdatePrBody(preview, marker);
  console.log('🚀 [template-updates] Committing', { repo: preview.repo_full_name, branch, files: preview.files.length });
  await commitFilesToBranch({
    ref: head.ref,
    baseSha: head.base_sha,
    branch,
    message: `${title}\n\nRe-rendered by Code Control from ${preview.template_repo} ${shortSha(preview.from_sha)}..${shortSha(target)}.`,
    files: preview.files.map((file) => ({ path: file.path, content: file.action === 'delete' ? null : file.content })),
  });
  const existing = await findOpenPullRequest(head.ref, branch);
  if (existing) await updatePullRequestBody(head.ref, existing.number, body);
  const pullRequest = existing ?? (await createPullRequest({ ref: head.ref, head: branch, base: head.base_branch, title, body }));
  console.log('✅ [template-updates] PR ready', { repo: preview.repo_full_name, pr: pullRequest.html_url });
  return {
    ...base,
    outcome: 'opened',
    pr_url: pullRequest.html_url,
    pr_number: pullRequest.number,
    files: preview.files.length,
    message: `${existing ? 'Updated' : 'Opened'} PR #${pullRequest.number} in ${preview.repo_name} (${preview.files.length} file(s)). Review and merge it on GitHub; merging records ${shortSha(target)} as the new template baseline.`,
  };
};
