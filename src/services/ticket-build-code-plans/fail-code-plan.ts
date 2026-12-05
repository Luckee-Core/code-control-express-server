import { updateTicketBuild } from '../../data/ticket-builds';
import { updateTicketBuildCodePlan } from '../../data/ticket-build-code-plans';
import type { CanonicalDataClient } from '../canonical-data-client';

/**
 * Marks a code plan failed and its build plan_failed (never throws; logs instead).
 */
export const failCodePlan = async (
  client: CanonicalDataClient,
  input: { buildId: string; codePlanId: string; error: string; usage: { input_tokens: number; output_tokens: number } | null },
): Promise<void> => {
  try {
    await updateTicketBuildCodePlan(client, input.codePlanId, {
      status: 'failed',
      error: input.error,
      input_tokens: input.usage?.input_tokens ?? 0,
      output_tokens: input.usage?.output_tokens ?? 0,
      completed_at: new Date().toISOString(),
    });
    await updateTicketBuild(client, input.buildId, { status: 'plan_failed', error: input.error });
  } catch (error) {
    console.error('❌ [code-plans] Could not mark the plan failed', { plan: input.codePlanId, error });
  }
};
