import { listCreateCodebaseRunReposByRunId, upsertCreateCodebaseRunRepo } from '../../data/create-codebase-run-repos';
import { getCreateCodebaseRunById, updateCreateCodebaseRun } from '../../data/create-codebase-runs';
import { createSoftwareSystem, getSoftwareSystemById } from '../../data/software-systems';
import type {
  CreateCodebaseRun,
  CreateCodebaseRunStageKey,
  CreateCodebaseRunStatus,
  UpdateCreateCodebaseRunInput,
} from '../../model/create-codebase-run';
import type { CanonicalDataClient } from '../canonical-data-client';
import { processCreateDataModelProposal } from '../data-model-proposals/process-create-data-model-proposal';
import { processApplySetupPreset } from '../software-system-setup/process-apply-setup-preset';
import { buildCodebaseMessage } from './build-codebase-message';
import { DEFAULT_PRESET_KEY, readCreateCodebaseGithubOwner } from './config';
import { finishCodebaseStage, resetCodebaseStages, skipCodebaseStagesAfter, startCodebaseStage } from './record-codebase-stage';
import { resolveCodebaseCustomer } from './resolve-codebase-customer';
import { resolveCodebaseProject } from './resolve-codebase-project';
import { resolveCodebaseProjectType } from './resolve-codebase-project-type';
import type { CreateCodebaseAiClient } from './types';

/** Runs with a job in this process (run id → job). A run `running` with no job here was cut off by a restart. */
export const activeCreateCodebaseRuns = new Map<string, Promise<void>>();

/** Thrown inside a run to end it early (needs_customer, already_exists, failed) after a stage decided so. */
class CodebaseRunStop extends Error {
  constructor(
    readonly status: Exclude<CreateCodebaseRunStatus, 'running'>,
    readonly stage: CreateCodebaseRunStageKey,
    message: string,
  ) {
    super(message);
  }
}

const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * The fixed stages of "Create codebase" (express ADR 018). AI only suggests (customer, project, project type);
 * this code executes: create the software system → apply its preset under the GitHub owner (repos from
 * templates) → start the data-model draft from the person's words. Stops there; never builds or delivers.
 * Every id a stage creates is saved on the run first, so a resumed run reuses it instead of creating again.
 */
const executeCreateCodebase = async (
  client: CanonicalDataClient,
  ai: CreateCodebaseAiClient,
  runId: string,
): Promise<'completed' | 'completed_with_errors'> => {
  const loaded = await getCreateCodebaseRunById(client, runId);
  if (!loaded) throw new Error(`Create codebase run ${runId} not found`);
  let run: CreateCodebaseRun = loaded;
  const save = async (patch: UpdateCreateCodebaseRunInput): Promise<void> => {
    run = (await updateCreateCodebaseRun(client, run.id, patch)) ?? run;
  };
  const fail = async (stage: CreateCodebaseRunStageKey, error: string): Promise<never> => {
    await finishCodebaseStage(client, run.id, stage, { status: 'failed', error });
    throw new CodebaseRunStop('failed', stage, error);
  };

  await resetCodebaseStages(client, run.id);

  // 1. Customer
  await startCodebaseStage(client, run.id, 'customer');
  let customer: { id: string; name: string };
  if (run.customer_id) {
    customer = { id: run.customer_id, name: run.customer_name ?? run.customer_id };
    await finishCodebaseStage(client, run.id, 'customer', { status: 'completed', note: `Reused customer "${customer.name}" from the earlier attempt` });
  } else {
    const resolved = await resolveCodebaseCustomer(client, ai, run);
    if (resolved.kind === 'failed') return fail('customer', resolved.error);
    if (resolved.kind === 'none') {
      await finishCodebaseStage(client, run.id, 'customer', { status: 'completed', note: `No customer: ${resolved.note}` });
      await skipCodebaseStagesAfter(client, run.id, 'customer', 'Needs a customer');
      throw new CodebaseRunStop('needs_customer', 'customer', 'Needs a customer');
    }
    customer = resolved.customer;
    await save({ customer_id: customer.id, customer_name: customer.name, customer_created: resolved.created });
    await finishCodebaseStage(client, run.id, 'customer', { status: 'completed', note: resolved.note });
  }

  // 2–4. Project, project type, create the software system
  let systemId: string;
  let presetKey: string;
  if (run.software_system_id) {
    const system = await getSoftwareSystemById(client, run.software_system_id);
    if (!system) {
      await startCodebaseStage(client, run.id, 'project');
      return fail('project', `Software system ${run.software_system_id} created by the earlier attempt no longer exists`);
    }
    systemId = run.software_system_id;
    presetKey = run.setup_preset_key ?? system.setup_preset_key ?? DEFAULT_PRESET_KEY;
    const note = `Reused software system "${run.software_system_name ?? system.name}" from the earlier attempt`;
    for (const stage of ['project', 'project_type', 'create_project'] as const) {
      await startCodebaseStage(client, run.id, stage);
      await finishCodebaseStage(client, run.id, stage, { status: 'completed', note });
    }
  } else {
    await startCodebaseStage(client, run.id, 'project');
    const project = await resolveCodebaseProject(client, ai, run, customer);
    if (project.kind === 'failed') return fail('project', project.error);
    if (project.kind === 'existing') {
      await save({ software_system_id: project.project.id, software_system_name: project.project.name, software_system_existing: true });
      await finishCodebaseStage(client, run.id, 'project', { status: 'completed', note: project.note });
      await skipCodebaseStagesAfter(client, run.id, 'project', 'The software system already exists');
      throw new CodebaseRunStop('already_exists', 'project', project.note);
    }
    await finishCodebaseStage(client, run.id, 'project', { status: 'completed', note: project.note });

    await startCodebaseStage(client, run.id, 'project_type');
    const projectType = await resolveCodebaseProjectType(client, ai, run);
    if (projectType.kind === 'failed') return fail('project_type', projectType.error);
    presetKey = projectType.presetKey;
    await save({ setup_preset_key: presetKey });
    await finishCodebaseStage(client, run.id, 'project_type', { status: 'completed', note: projectType.note });

    await startCodebaseStage(client, run.id, 'create_project');
    try {
      const system = await createSoftwareSystem(client, {
        customer_id: customer.id,
        name: project.name,
        description: project.description || null,
        setup_preset_key: presetKey,
      });
      systemId = system.id;
      await save({ software_system_id: system.id, software_system_name: system.name, software_system_existing: false });
      await finishCodebaseStage(client, run.id, 'create_project', { status: 'completed', note: `Created software system "${system.name}"` });
    } catch (error) {
      return fail('create_project', `Could not create the software system: ${errorText(error)}`);
    }
  }

  // 5. Apply the setup preset (GitHub repos from templates)
  await startCodebaseStage(client, run.id, 'apply_preset');
  const owner = readCreateCodebaseGithubOwner();
  let applied: Awaited<ReturnType<typeof processApplySetupPreset>>;
  try {
    applied = await processApplySetupPreset(client, { projectId: systemId, presetKey, owner });
  } catch (error) {
    return fail('apply_preset', `Applying the ${presetKey} preset failed: ${errorText(error)}`);
  }
  if (applied.kind === 'project_not_found') return fail('apply_preset', 'Software system not found');
  if (applied.kind === 'preset_not_found') return fail('apply_preset', `Setup preset "${presetKey}" not found or not active`);
  for (const result of applied.results) {
    await upsertCreateCodebaseRunRepo(client, {
      run_id: run.id,
      role: result.role,
      role_name: result.role_name,
      status: result.status,
      repo_name: result.repo_name,
      repo_url: result.repo_url,
      error: result.error,
    });
  }
  const problems = applied.results.filter((result) => result.status === 'failed' || result.status === 'template_missing');
  const created = applied.results.filter((result) => result.status === 'created').length;
  const already = applied.results.filter((result) => result.status === 'already_done').length;
  await finishCodebaseStage(client, run.id, 'apply_preset', {
    status: 'completed',
    note: `${presetKey} under ${owner}: ${created} created, ${already} already there, ${problems.length} not created`,
    error: problems.length ? problems.map((result) => `${result.role}: ${result.error ?? result.status}`).join('; ') : null,
  });

  // 6. Data-model draft from the person's words (generation continues in the background)
  await startCodebaseStage(client, run.id, 'data_model');
  if (run.proposal_id) {
    await finishCodebaseStage(client, run.id, 'data_model', { status: 'completed', note: 'Reused the data model draft from the earlier attempt' });
  } else {
    try {
      const proposal = await processCreateDataModelProposal(client, { softwareSystemId: systemId, contextText: run.input_text });
      await save({ proposal_id: proposal.id });
      await finishCodebaseStage(client, run.id, 'data_model', { status: 'completed', note: `Data model draft v${proposal.version} started (approve it in Code Control)` });
    } catch (error) {
      return fail('data_model', `Could not start the data model draft: ${errorText(error)}`);
    }
  }

  return problems.length ? 'completed_with_errors' : 'completed';
};

/** Saves the run's final status, error and message. */
const finishRun = async (
  client: CanonicalDataClient,
  runId: string,
  status: Exclude<CreateCodebaseRunStatus, 'running'>,
  stage: CreateCodebaseRunStageKey | null,
  error: string | null,
): Promise<void> => {
  const run = await getCreateCodebaseRunById(client, runId);
  if (!run) return;
  const repos = await listCreateCodebaseRunReposByRunId(client, runId);
  const ended: CreateCodebaseRun = { ...run, status, error };
  const message = buildCodebaseMessage(ended, repos, stage);
  await updateCreateCodebaseRun(client, runId, {
    status,
    error,
    message,
    current_stage: status === 'failed' ? stage : null,
    finished_at: new Date().toISOString(),
  });
  console.log(`${status === 'failed' ? '❌' : '✅'} [create-codebase] Run ${status}`, { runId, message });
};

/**
 * Starts (or resumes) a run in the background and returns its job, which never rejects: every outcome is
 * saved on the run. A resumed run is set back to running first.
 */
export const startCreateCodebaseRun = (
  client: CanonicalDataClient,
  ai: CreateCodebaseAiClient,
  run: CreateCodebaseRun,
): Promise<void> => {
  const existing = activeCreateCodebaseRuns.get(run.id);
  if (existing) return existing;

  const job = (async () => {
    if (run.status !== 'running' || run.error || run.finished_at) {
      await updateCreateCodebaseRun(client, run.id, { status: 'running', error: null, message: '', finished_at: null });
      console.log('🚀 [create-codebase] Resuming run', { runId: run.id, from: run.status });
    }
    try {
      const status = await executeCreateCodebase(client, ai, run.id);
      await finishRun(client, run.id, status, null, null);
    } catch (error) {
      if (error instanceof CodebaseRunStop) {
        await finishRun(client, run.id, error.status, error.stage, error.status === 'failed' ? error.message : null);
        return;
      }
      const current = await getCreateCodebaseRunById(client, run.id).catch(() => null);
      await finishRun(client, run.id, 'failed', current?.current_stage ?? null, errorText(error));
    }
  })()
    .catch((error) => {
      console.error('❌ [create-codebase] Could not save the run outcome', { runId: run.id, error: errorText(error) });
    })
    .finally(() => {
      activeCreateCodebaseRuns.delete(run.id);
    });

  activeCreateCodebaseRuns.set(run.id, job);
  return job;
};
