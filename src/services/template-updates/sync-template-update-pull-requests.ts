import { updateDataModelDelivery } from '../../data/data-model-deliveries';
import type { DataModelDelivery } from '../../model/data-model-delivery';
import type { CanonicalDataClient } from '../canonical-data-client';
import { compareCommitLog, listPullRequestsByBranchPrefix, type GithubRepoRef } from '../github';
import { parseTemplateUpdateMarker, TEMPLATE_UPDATE_BRANCH_PREFIX } from './config';
import type { TemplateUpdatePullRequest } from './types';

const parseRepo = (fullName: string): GithubRepoRef | null => {
  const [owner, repo] = fullName.split('/');
  return owner && repo ? { owner, repo } : null;
};

/**
 * Reads the repo's template update PRs on GitHub. For each merged one, moves the template_sha of
 * the deliveries its marker lists to the PR's target commit, so the next template update starts
 * there (ADR 017). Only moves forward: a delivery whose commit is not an ancestor of the target
 * (re-delivered since with newer templates) is left alone, so this is safe to repeat.
 * Returns the newest open template update PR, and the deliveries with any updates applied.
 */
export const syncTemplateUpdatePullRequests = async (
  client: CanonicalDataClient,
  input: { ref: GithubRepoRef; history: DataModelDelivery[] },
): Promise<{ open: TemplateUpdatePullRequest | null; history: DataModelDelivery[] }> => {
  const pulls = await listPullRequestsByBranchPrefix(input.ref, TEMPLATE_UPDATE_BRANCH_PREFIX);
  const history = [...input.history];
  let open: TemplateUpdatePullRequest | null = null;
  for (const pull of pulls) {
    const marker = parseTemplateUpdateMarker(pull.body);
    if (!marker) continue;
    if (pull.state === 'open') {
      open ??= { number: pull.number, html_url: pull.html_url, branch: pull.head_ref, target_sha: marker.target_sha };
      continue;
    }
    if (!pull.merged) continue;
    const templateRef = parseRepo(marker.template_repo);
    if (!templateRef) continue;
    for (const item of marker.deliveries) {
      const index = history.findIndex((delivery) => delivery.id === item.delivery_id);
      const delivery = history[index];
      if (!delivery || delivery.template_repo !== marker.template_repo || !delivery.template_sha || delivery.template_sha === marker.target_sha) continue;
      try {
        const compare = await compareCommitLog(templateRef, delivery.template_sha, marker.target_sha);
        if (compare.status !== 'ahead') continue;
        const updated = await updateDataModelDelivery(client, delivery.id, { template_sha: marker.target_sha });
        if (updated) history[index] = updated;
        console.log('✅ [template-updates] Baseline moved', { delivery: delivery.id, kind: delivery.kind, pr: pull.number, to: marker.target_sha.slice(0, 7) });
      } catch (error) {
        console.warn('⚠️ [template-updates] Could not move baseline', { delivery: delivery.id, error: error instanceof Error ? error.message : error });
      }
    }
  }
  return { open, history };
};
