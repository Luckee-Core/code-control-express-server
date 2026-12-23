import type { CreateCodebaseRunRepo } from '../../model/create-codebase-run';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Lists a run's repo rows.
 */
export const listCreateCodebaseRunReposByRunId = async (
  client: CanonicalDataClient,
  runId: string,
): Promise<CreateCodebaseRunRepo[]> => invokeCanonicalDataOperation<CreateCodebaseRunRepo[]>(client, 'listCreateCodebaseRunReposByRunId', [runId]);
