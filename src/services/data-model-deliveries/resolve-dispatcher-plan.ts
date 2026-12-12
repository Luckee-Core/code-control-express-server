import { getSoftwareSystemById, updateSoftwareSystem } from '../../data/software-systems';
import { getSoftwareSystemReposBySoftwareSystemId, insertSoftwareSystemRepo } from '../../data/software-system-repos';
import type { SoftwareSystem } from '../../model/software-system';
import type { SoftwareSystemRepo } from '../../model/software-system-repo';
import { parseTemplateEnv } from '../../utils/github';
import type { CanonicalDataClient } from '../canonical-data-client';
import { buildDispatcherPlan, dispatcherProjectId, type DispatcherPlan } from '../codegen';
import type { GithubRepoRef } from '../github';
import { resolveRoleRepo } from './resolve-role-repos';

/** The shared main gateway repo (MAIN_GATEWAY_REPO=owner/repo), or null when unset. */
export const readMainGatewayRepo = (): GithubRepoRef | null => parseTemplateEnv(process.env.MAIN_GATEWAY_REPO);

/**
 * Tags the main gateway repo on the software system (role gateway) so the dispatcher delivery can
 * open its PR there. One shared repo, linked to every system that delivers a dispatcher.
 */
export const ensureGatewayRepoLinked = async (
  client: CanonicalDataClient,
  system: SoftwareSystem,
  repos: SoftwareSystemRepo[],
): Promise<SoftwareSystemRepo[]> => {
  if (repos.some((repo) => repo.role === 'gateway')) return repos;
  const ref = readMainGatewayRepo();
  if (!ref) return repos;
  console.log('🚀 [dispatcher-plan] Linking main gateway repo', { system: system.id, repo: `${ref.owner}/${ref.repo}` });
  await insertSoftwareSystemRepo(client, {
    customer_id: system.customer_id,
    software_system_id: system.id,
    repo_type: 'express',
    role: 'gateway',
    name: ref.repo,
    repo_url: `https://github.com/${ref.owner}/${ref.repo}`,
    clone_url: `https://github.com/${ref.owner}/${ref.repo}.git`,
  });
  return getSoftwareSystemReposBySoftwareSystemId(client, system.id);
};

/**
 * The dispatcher plan for a software system: its repo names, spawn folders, ids and secrets. No ports:
 * the main gateway and the project dispatcher pick runtime ports when they start each process (main
 * gateway ADR 017).
 */
export const resolveDispatcherPlan = async (client: CanonicalDataClient, softwareSystemId: string): Promise<DispatcherPlan> => {
  const system = await getSoftwareSystemById(client, softwareSystemId);
  if (!system) throw new Error('Software system not found');
  const repos = await getSoftwareSystemReposBySoftwareSystemId(client, softwareSystemId);
  const name = system.name.trim() || 'App';
  const repoName = (role: Parameters<typeof resolveRoleRepo>[1]): string | null => resolveRoleRepo(repos, role)?.name ?? null;
  return buildDispatcherPlan({
    slug: dispatcherProjectId(name),
    name,
    description: system.description,
    repos: {
      storage: repoName('storage'),
      express: repoName('express'),
      dispatcher: repoName('dispatcher'),
      dispatcher_web: repoName('dispatcher-web'),
    },
    delivered: Boolean(system.dispatcher_delivered_at),
    studioReposRoot: process.env.STUDIO_REPOS_ROOT ?? null,
  });
};

/** Records the first Dispatcher delivery on the software system (later API updates expose new routes). */
export const markDispatcherDelivered = async (client: CanonicalDataClient, softwareSystemId: string, plan: DispatcherPlan): Promise<void> => {
  if (plan.delivered) return;
  await updateSoftwareSystem(client, softwareSystemId, { dispatcher_delivered_at: new Date().toISOString() });
  plan.delivered = true;
  console.log('✅ [dispatcher-plan] Dispatcher delivered', { system: softwareSystemId });
};
