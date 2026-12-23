import type { CreateCodebaseRunRepo, UpsertCreateCodebaseRunRepoInput } from '../../model/create-codebase-run';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Inserts or replaces one repo row of a run by (run_id, role).
 */
export const upsertCreateCodebaseRunRepo = async (
  client: CanonicalDataClient,
  input: UpsertCreateCodebaseRunRepoInput,
): Promise<CreateCodebaseRunRepo> => invokeCanonicalDataOperation<CreateCodebaseRunRepo>(client, 'upsertCreateCodebaseRunRepo', [input]);
