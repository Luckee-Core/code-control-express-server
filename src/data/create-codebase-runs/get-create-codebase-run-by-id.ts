import type { CreateCodebaseRun } from '../../model/create-codebase-run';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Gets one create-codebase run; null when not found.
 */
export const getCreateCodebaseRunById = async (
  client: CanonicalDataClient,
  id: string,
): Promise<CreateCodebaseRun | null> => invokeCanonicalDataOperation<CreateCodebaseRun | null>(client, 'getCreateCodebaseRunById', [id]);
