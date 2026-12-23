import type {
  CreateCodebaseRun,
  CreateCodebaseRunRepo,
  CreateCodebaseRunStage,
} from '../../model/create-codebase-run';
import { buildCodebaseMessage } from './build-codebase-message';
import type { CreateCodebaseResult } from './types';

/**
 * The response body for a run (what the caller stores). A running run's message is built live; an ended
 * run's stored message is used. Pure.
 */
export const describeCreateCodebaseRun = (
  run: CreateCodebaseRun,
  stages: CreateCodebaseRunStage[],
  repos: CreateCodebaseRunRepo[],
): CreateCodebaseResult => {
  const createdProject = Boolean(run.software_system_id) && !run.software_system_existing;
  return {
    runId: run.id,
    status: run.status,
    customer: { id: run.customer_id, name: run.customer_name, created: run.customer_created },
    project: {
      id: run.software_system_id,
      name: run.software_system_name,
      created: createdProject,
      existing: run.software_system_existing,
    },
    preset: run.setup_preset_key,
    repos: repos.map((repo) => ({
      role: repo.role,
      name: repo.repo_name,
      url: repo.repo_url,
      status: repo.status,
      error: repo.error,
    })),
    proposalId: run.proposal_id,
    message: run.status === 'running' || !run.message ? buildCodebaseMessage(run, repos) : run.message,
    error: run.error,
    stages: stages.map((stage) => ({ stage: stage.stage, status: stage.status, note: stage.note, error: stage.error })),
  };
};
