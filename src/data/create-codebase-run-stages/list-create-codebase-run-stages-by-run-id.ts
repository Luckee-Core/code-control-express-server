import type { CreateCodebaseRunStage } from '../../model/create-codebase-run';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Lists a run's stages in order.
 */
export const listCreateCodebaseRunStagesByRunId = async (
  client: CanonicalDataClient,
  runId: string,
): Promise<CreateCodebaseRunStage[]> => invokeCanonicalDataOperation<CreateCodebaseRunStage[]>(client, 'listCreateCodebaseRunStagesByRunId', [runId]);
