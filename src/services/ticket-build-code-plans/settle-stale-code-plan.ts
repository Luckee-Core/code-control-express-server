import { listTicketBuildCodePlansByBuildId } from '../../data/ticket-build-code-plans';
import { getTicketBuildById, updateTicketBuild } from '../../data/ticket-builds';
import type { TicketBuild } from '../../model/ticket-build';
import type { CanonicalDataClient } from '../canonical-data-client';
import { activeCodePlans } from './active-code-plans';
import { STALE_CODE_PLAN_MS } from './config';
import { failCodePlan } from './fail-code-plan';

/**
 * When a build is `planning` but its newest code plan has been planning too long with no live job in
 * this process (the API restarted mid-plan), marks that plan failed and the build plan_failed.
 * Returns the build as it should be shown.
 */
export const settleStaleCodePlan = async (client: CanonicalDataClient, build: TicketBuild): Promise<TicketBuild> => {
  if (build.status !== 'planning') return build;
  const [latest] = await listTicketBuildCodePlansByBuildId(client, build.id);
  if (!latest) {
    // A build planned before code plans existed (ADR 013) and interrupted mid-plan.
    if (Date.now() - new Date(build.updated_at).getTime() < STALE_CODE_PLAN_MS) return build;
    return (
      (await updateTicketBuild(client, build.id, {
        status: 'plan_failed',
        error: 'Planning was interrupted (the API restarted). Revise to write a code plan.',
      })) ?? build
    );
  }
  if (latest.status !== 'planning' || activeCodePlans.has(latest.id)) return build;
  if (Date.now() - new Date(latest.created_at).getTime() < STALE_CODE_PLAN_MS) return build;
  console.warn('⚠️ [code-plans] Marking interrupted plan failed', { build: build.id, plan: latest.id });
  await failCodePlan(client, {
    buildId: build.id,
    codePlanId: latest.id,
    error: 'Planning was interrupted (the API restarted). Revise or create the plan again.',
    usage: null,
  });
  return (await getTicketBuildById(client, build.id)) ?? build;
};
