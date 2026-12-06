import { getAgentRunById, updateAgentRun } from '../../data/agent-runs';
import type { CanonicalDataClient } from '../canonical-data-client';

/** Adds one AI call's tokens and duration to its agent run and records the model that served it. */
export const addRunUsage = async (
  client: CanonicalDataClient,
  runId: string,
  usage: { model: string; input_tokens: number; output_tokens: number; duration_ms: number },
): Promise<void> => {
  const run = await getAgentRunById(client, runId);
  if (!run) return;
  await updateAgentRun(client, runId, {
    model: usage.model,
    input_tokens: run.input_tokens + usage.input_tokens,
    output_tokens: run.output_tokens + usage.output_tokens,
    duration_ms: run.duration_ms + usage.duration_ms,
  });
};
