import type {
  CreateCodebaseRun,
  CreateCodebaseRunRepo,
  CreateCodebaseRunStageKey,
} from '../../model/create-codebase-run';

const STAGE_LABELS: Record<CreateCodebaseRunStageKey, string> = {
  customer: 'customer',
  project: 'project',
  project_type: 'project type',
  create_project: 'create project',
  apply_preset: 'GitHub repos',
  data_model: 'data model draft',
};

export const codebaseStageLabel = (stage: CreateCodebaseRunStageKey | null): string => (stage ? STAGE_LABELS[stage] : 'start');

const forCustomer = (run: CreateCodebaseRun): string =>
  run.customer_name ? ` for ${run.customer_name}${run.customer_created ? ' (new draft customer; review it in My Ops Tracker)' : ''}` : '';

const repoProblems = (repos: CreateCodebaseRunRepo[]): CreateCodebaseRunRepo[] =>
  repos.filter((repo) => repo.status === 'failed' || repo.status === 'template_missing');

/**
 * One-line human summary of a run for the caller (stored on the run when it ends; built live while it runs).
 * `failedStage` names the stage that failed. Pure.
 */
export const buildCodebaseMessage = (
  run: CreateCodebaseRun,
  repos: CreateCodebaseRunRepo[],
  failedStage: CreateCodebaseRunStageKey | null = null,
): string => {
  const name = run.software_system_name ? `"${run.software_system_name}"` : 'the codebase';
  const repoCount = repos.filter((repo) => repo.status === 'created' || repo.status === 'already_done').length;
  const problems = repoProblems(repos);
  switch (run.status) {
    case 'running':
      return `Creating ${name}${forCustomer(run)} in Code Control (now: ${codebaseStageLabel(run.current_stage)}); it continues in the background. Run ${run.id}.`;
    case 'needs_customer':
      return 'Needs a customer: the text names no customer Code Control knows and does not ask to create one. Nothing was created; name an existing customer or ask for a new one, then retry.';
    case 'already_exists':
      return `${name}${run.customer_name ? ` already exists for ${run.customer_name}` : ' already exists'}; nothing was created.`;
    case 'completed':
    case 'completed_with_errors': {
      const base = `Created ${name}${forCustomer(run)} as ${run.setup_preset_key ?? 'standard'} with ${repoCount} GitHub repo${repoCount === 1 ? '' : 's'}; the data model draft is being written: review and approve it in Code Control.`;
      if (problems.length === 0) return base;
      const detail = problems.map((repo) => `${repo.role} (${repo.error ?? repo.status})`).join(', ');
      return `${base} ${problems.length} repo${problems.length === 1 ? '' : 's'} not created: ${detail}.`;
    }
    case 'failed': {
      const made = [
        run.customer_created && run.customer_name ? `draft customer ${run.customer_name}` : null,
        run.software_system_id ? `software system ${name}` : null,
        repoCount > 0 ? `${repoCount} repo${repoCount === 1 ? '' : 's'}` : null,
      ].filter(Boolean);
      return `Create codebase failed at the ${codebaseStageLabel(failedStage ?? run.current_stage)} stage: ${run.error ?? 'unknown error'}.${made.length ? ` Already created: ${made.join(', ')}.` : ''} Retry resumes from there.`;
    }
  }
};
