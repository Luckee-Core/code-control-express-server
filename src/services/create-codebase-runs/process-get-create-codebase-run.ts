import type { CanonicalDataClient } from '../canonical-data-client';
import { CreateCodebaseRequestError } from './create-codebase-request-error';
import { loadCreateCodebaseResult } from './load-create-codebase-result';
import type { CreateCodebaseResult } from './types';

/** GET /api/data/create-codebase-runs/:id: the run as the caller's response body. 404 when unknown. */
export const processGetCreateCodebaseRun = async (
  client: CanonicalDataClient,
  runId: string,
): Promise<CreateCodebaseResult> => {
  const result = await loadCreateCodebaseResult(client, runId);
  if (!result) throw new CreateCodebaseRequestError(404, 'Create codebase run not found');
  return result;
};
