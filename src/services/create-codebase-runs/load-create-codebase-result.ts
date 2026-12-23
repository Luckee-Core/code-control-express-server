import { listCreateCodebaseRunReposByRunId } from '../../data/create-codebase-run-repos';
import { listCreateCodebaseRunStagesByRunId } from '../../data/create-codebase-run-stages';
import { getCreateCodebaseRunById } from '../../data/create-codebase-runs';
import type { CanonicalDataClient } from '../canonical-data-client';
import { describeCreateCodebaseRun } from './describe-create-codebase-run';
import type { CreateCodebaseResult } from './types';

/** Reads a run with its stages and repos as the response body; null when the run does not exist. */
export const loadCreateCodebaseResult = async (
  client: CanonicalDataClient,
  runId: string,
): Promise<CreateCodebaseResult | null> => {
  const [run, stages, repos] = await Promise.all([
    getCreateCodebaseRunById(client, runId),
    listCreateCodebaseRunStagesByRunId(client, runId),
    listCreateCodebaseRunReposByRunId(client, runId),
  ]);
  return run ? describeCreateCodebaseRun(run, stages, repos) : null;
};
