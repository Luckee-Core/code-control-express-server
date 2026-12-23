import type { CreateCodebaseRun, UpdateCreateCodebaseRunInput } from '../../model/create-codebase-run';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Updates a create-codebase run; null when not found.
 */
export const updateCreateCodebaseRun = async (
  client: CanonicalDataClient,
  id: string,
  input: UpdateCreateCodebaseRunInput,
): Promise<CreateCodebaseRun | null> =>
  invokeCanonicalDataOperation<CreateCodebaseRun | null>(client, 'updateCreateCodebaseRun', [id, input]);
