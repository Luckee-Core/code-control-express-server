import { listTicketBuildCodePlanReposByCodePlanId } from '../../data/ticket-build-code-plan-repos';
import { getLatestReadyTicketBuildCodePlanByBuildId } from '../../data/ticket-build-code-plans';
import { listTicketBuildReposByBuildId, updateTicketBuildRepo } from '../../data/ticket-build-repos';
import { getTicketBuildById, updateTicketBuild } from '../../data/ticket-builds';
import type { TicketBuild } from '../../model/ticket-build';
import type { TicketBuildCodePlanRepo } from '../../model/ticket-build-code-plan-repo';
import type { TicketBuildRepo } from '../../model/ticket-build-repo';
import type { CanonicalDataClient } from '../canonical-data-client';
import { readCursorApiKey, startCursorAgent } from '../cursor-agents';
import { buildCodePlanAgentPrompt } from '../ticket-build-code-plans';
import { finalizeTicketBuild } from './finalize-ticket-build';
import { loadRoleConventionsText } from './load-role-conventions-text';
import { TicketBuildRequestError } from './ticket-build-request-error';

/**
 * Approves the newest ready code plan and starts one coding agent per included repo that the plan
 * changes (in parallel; they share the plan). Records the approved plan on the build and the exact
 * agent prompt on each repo row, then the agent ids or the start error (ADR 013).
 */
export const processStartTicketBuild = async (client: CanonicalDataClient, id: string): Promise<TicketBuild> => {
  if (!readCursorApiKey()) throw new TicketBuildRequestError(503, 'CURSOR_API_KEY is not set on the Express server');
  const build = await getTicketBuildById(client, id);
  if (!build) throw new TicketBuildRequestError(404, 'Ticket build not found');
  if (build.status !== 'plan_ready') throw new TicketBuildRequestError(409, 'Only a plan waiting for review can be built');
  const plan = await getLatestReadyTicketBuildCodePlanByBuildId(client, id);
  if (!plan) throw new TicketBuildRequestError(409, 'This build has no ready code plan; revise it to write one');

  const [repos, planRepos] = await Promise.all([
    listTicketBuildReposByBuildId(client, id),
    listTicketBuildCodePlanReposByCodePlanId(client, plan.id),
  ]);
  const planRepoByRepoId = new Map(planRepos.map((planRepo) => [planRepo.ticket_build_repo_id, planRepo]));
  const pairs = repos
    .map((repo) => ({ repo, planRepo: planRepoByRepoId.get(repo.id) }))
    .filter((pair): pair is { repo: TicketBuildRepo; planRepo: TicketBuildCodePlanRepo } => Boolean(pair.planRepo));
  const toBuild = pairs.filter((pair) => pair.repo.included && pair.planRepo.changes_needed);
  if (toBuild.length === 0) throw new TicketBuildRequestError(400, 'Include at least one repository the plan changes');

  const started =
    (await updateTicketBuild(client, id, {
      status: 'building',
      approved_at: new Date().toISOString(),
      approved_code_plan_id: plan.id,
      error: null,
    })) ?? build;
  for (const pair of pairs.filter((pair) => !toBuild.includes(pair))) {
    await updateTicketBuildRepo(client, pair.repo.id, { status: 'skipped' });
  }
  const conventionsByRole = new Map<string, string>();
  for (const role of new Set(toBuild.map((pair) => pair.repo.role))) {
    conventionsByRole.set(role, await loadRoleConventionsText(client, role).catch(() => ''));
  }

  const rows = await Promise.all(
    toBuild.map(async ({ repo, planRepo }) => {
      const prompt = buildCodePlanAgentPrompt({
        build: started,
        plan,
        repo,
        planRepo,
        siblings: pairs,
        conventionsText: conventionsByRole.get(repo.role) ?? '',
      });
      await updateTicketBuildRepo(client, repo.id, { agent_prompt: prompt });
      const result = await startCursorAgent({ repoUrl: repo.repo_url, prompt });
      const now = new Date().toISOString();
      return result.success
        ? ((await updateTicketBuildRepo(client, repo.id, {
            status: 'running',
            cursor_agent_id: result.agentId,
            cursor_run_id: result.runId,
            error: null,
            started_at: now,
          })) ?? repo)
        : ((await updateTicketBuildRepo(client, repo.id, { status: 'failed', error: result.error, started_at: now, finished_at: now })) ?? repo);
    }),
  );
  const latest = await listTicketBuildReposByBuildId(client, id);
  const byId = new Map(rows.map((row) => [row.id, row]));
  console.log('🚀 [ticket-builds] Agents started', { build: id, plan: plan.version, started: rows.filter((row) => row.status === 'running').length });
  return finalizeTicketBuild(client, started, latest.map((repo) => byId.get(repo.id) ?? repo));
};
