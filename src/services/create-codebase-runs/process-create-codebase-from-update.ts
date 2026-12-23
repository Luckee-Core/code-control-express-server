import { insertCreateCodebaseRunOrGetExisting } from '../../data/create-codebase-runs';
import type { CanonicalDataClient } from '../canonical-data-client';
import { readCreateCodebaseSyncWaitMs } from './config';
import { loadCreateCodebaseResult } from './load-create-codebase-result';
import { activeCreateCodebaseRuns, startCreateCodebaseRun } from './run-create-codebase';
import type { CreateCodebaseAiClient, CreateCodebaseFromUpdateInput, CreateCodebaseResult } from './types';

/** Statuses a repeated request resumes: a failure, a missing customer (fixed since?) or a run cut off by a restart. */
const RESUMABLE = new Set(['failed', 'needs_customer', 'running']);

/** Resolves after `ms` without keeping the process alive. */
const waitAtMost = (ms: number): { promise: Promise<void>; cancel: () => void } => {
  let timer: NodeJS.Timeout | undefined;
  const promise = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, ms);
    timer.unref?.();
  });
  return { promise, cancel: () => clearTimeout(timer) };
};

/**
 * POST /api/data/create-codebase-runs/from-update (express ADR 018). Idempotent on (source, externalKey): a
 * new key creates a run and starts its stages in the background; a known key returns that run, and resumes
 * it when it ended failed or needs_customer, or was cut off by a restart (every stage reuses what an earlier
 * attempt created). Waits up to CREATE_CODEBASE_SYNC_WAIT_MS for the run to end, then answers with the run as
 * it stands (status running = still going; GET /:id to follow it).
 */
export const processCreateCodebaseFromUpdate = async (
  client: CanonicalDataClient,
  ai: CreateCodebaseAiClient,
  input: CreateCodebaseFromUpdateInput,
): Promise<{ created: boolean; result: CreateCodebaseResult }> => {
  const { run, created } = await insertCreateCodebaseRunOrGetExisting(client, {
    source: input.source,
    external_key: input.externalKey,
    input_text: input.text,
    sent_at: input.sentAt,
    time_zone: input.timeZone,
  });
  console.log('💾 [create-codebase] Run', { runId: run.id, created, status: run.status });

  let job = activeCreateCodebaseRuns.get(run.id);
  if (!job && (created || RESUMABLE.has(run.status))) {
    job = startCreateCodebaseRun(client, ai, run);
  }
  if (job) {
    const timer = waitAtMost(readCreateCodebaseSyncWaitMs());
    await Promise.race([job, timer.promise]);
    timer.cancel();
  }

  const result = await loadCreateCodebaseResult(client, run.id);
  if (!result) throw new Error(`Create codebase run ${run.id} disappeared`);
  return { created, result };
};
