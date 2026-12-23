import { upsertCreateCodebaseRunStage } from '../../data/create-codebase-run-stages';
import { updateCreateCodebaseRun } from '../../data/create-codebase-runs';
import type { CreateCodebaseRunStageKey, CreateCodebaseRunStageStatus } from '../../model/create-codebase-run';
import type { CanonicalDataClient } from '../canonical-data-client';
import { CREATE_CODEBASE_STAGES, stagePosition } from './config';

/** Writes every stage as pending (start of a run, or of a resumed one). */
export const resetCodebaseStages = async (client: CanonicalDataClient, runId: string): Promise<void> => {
  for (const stage of CREATE_CODEBASE_STAGES) {
    await upsertCreateCodebaseRunStage(client, {
      run_id: runId,
      stage,
      position: stagePosition(stage),
      status: 'pending',
      note: null,
      error: null,
      started_at: null,
      finished_at: null,
    });
  }
};

/** Marks a stage running and makes it the run's current stage. */
export const startCodebaseStage = async (
  client: CanonicalDataClient,
  runId: string,
  stage: CreateCodebaseRunStageKey,
): Promise<void> => {
  await upsertCreateCodebaseRunStage(client, {
    run_id: runId,
    stage,
    position: stagePosition(stage),
    status: 'running',
    started_at: new Date().toISOString(),
  });
  await updateCreateCodebaseRun(client, runId, { current_stage: stage });
  console.log('🚀 [create-codebase] Stage started', { runId, stage });
};

/** Ends a stage with its outcome and a one-line note. */
export const finishCodebaseStage = async (
  client: CanonicalDataClient,
  runId: string,
  stage: CreateCodebaseRunStageKey,
  outcome: { status: Exclude<CreateCodebaseRunStageStatus, 'pending' | 'running'>; note?: string | null; error?: string | null },
): Promise<void> => {
  await upsertCreateCodebaseRunStage(client, {
    run_id: runId,
    stage,
    position: stagePosition(stage),
    status: outcome.status,
    note: outcome.note ?? null,
    error: outcome.error ?? null,
    finished_at: new Date().toISOString(),
  });
  const log = outcome.status === 'failed' ? console.warn : console.log;
  log(`${outcome.status === 'failed' ? '⚠️' : '✅'} [create-codebase] Stage ${outcome.status}`, {
    runId,
    stage,
    note: outcome.note ?? null,
    error: outcome.error ?? null,
  });
};

/** Marks the stages after `stage` skipped (the run stopped early). */
export const skipCodebaseStagesAfter = async (
  client: CanonicalDataClient,
  runId: string,
  stage: CreateCodebaseRunStageKey,
  note: string,
): Promise<void> => {
  const later = CREATE_CODEBASE_STAGES.slice(CREATE_CODEBASE_STAGES.indexOf(stage) + 1);
  for (const next of later) {
    await upsertCreateCodebaseRunStage(client, {
      run_id: runId,
      stage: next,
      position: stagePosition(next),
      status: 'skipped',
      note,
    });
  }
};
