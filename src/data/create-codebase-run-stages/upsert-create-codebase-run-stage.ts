import type { CreateCodebaseRunStage, UpsertCreateCodebaseRunStageInput } from '../../model/create-codebase-run';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Inserts or updates one stage row of a run by (run_id, stage); undefined fields keep their value.
 */
export const upsertCreateCodebaseRunStage = async (
  client: CanonicalDataClient,
  input: UpsertCreateCodebaseRunStageInput,
): Promise<CreateCodebaseRunStage> => invokeCanonicalDataOperation<CreateCodebaseRunStage>(client, 'upsertCreateCodebaseRunStage', [input]);
