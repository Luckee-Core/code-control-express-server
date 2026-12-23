import type { CreateCodebaseRun, CreateCreateCodebaseRunInput } from '../../model/create-codebase-run';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Inserts a run in status running, or returns the run already recorded for (source, external_key) with created false.
 */
export const insertCreateCodebaseRunOrGetExisting = async (
  client: CanonicalDataClient,
  input: CreateCreateCodebaseRunInput,
): Promise<{ run: CreateCodebaseRun; created: boolean }> => invokeCanonicalDataOperation<{ run: CreateCodebaseRun; created: boolean }>(client, 'insertCreateCodebaseRunOrGetExisting', [input]);
