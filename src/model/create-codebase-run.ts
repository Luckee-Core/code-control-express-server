/** Lifecycle of a create-codebase run (storage ADR 027). Every status but running is final until a retry resumes it. */
export type CreateCodebaseRunStatus =
  | 'running'
  | 'completed'
  | 'completed_with_errors'
  | 'needs_customer'
  | 'already_exists'
  | 'failed';

/** The fixed stages, in order. */
export type CreateCodebaseRunStageKey =
  | 'customer'
  | 'project'
  | 'project_type'
  | 'create_project'
  | 'apply_preset'
  | 'data_model';

export type CreateCodebaseRunStageStatus = 'pending' | 'running' | 'completed' | 'skipped' | 'failed';

export type CreateCodebaseRunRepoStatus = 'created' | 'already_done' | 'template_missing' | 'failed';

/** Row in create_codebase_runs: one "Create codebase" request from a caller, idempotent on (source, external_key). */
export type CreateCodebaseRun = {
  id: string;
  source: string;
  external_key: string;
  input_text: string;
  sent_at: string | null;
  time_zone: string | null;
  status: CreateCodebaseRunStatus;
  current_stage: CreateCodebaseRunStageKey | null;
  /** My Ops Tracker customers.id (no FK). */
  customer_id: string | null;
  customer_name: string | null;
  customer_created: boolean;
  software_system_id: string | null;
  software_system_name: string | null;
  software_system_existing: boolean;
  setup_preset_key: string | null;
  proposal_id: string | null;
  message: string;
  error: string | null;
  started_at: string;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CreateCreateCodebaseRunInput = {
  source: string;
  external_key: string;
  input_text: string;
  sent_at: string | null;
  time_zone: string | null;
};

export type UpdateCreateCodebaseRunInput = {
  status?: CreateCodebaseRunStatus;
  current_stage?: CreateCodebaseRunStageKey | null;
  customer_id?: string | null;
  customer_name?: string | null;
  customer_created?: boolean;
  software_system_id?: string | null;
  software_system_name?: string | null;
  software_system_existing?: boolean;
  setup_preset_key?: string | null;
  proposal_id?: string | null;
  message?: string;
  error?: string | null;
  finished_at?: string | null;
};

/** Row in create_codebase_run_stages. */
export type CreateCodebaseRunStage = {
  id: string;
  run_id: string;
  stage: CreateCodebaseRunStageKey;
  position: number;
  status: CreateCodebaseRunStageStatus;
  note: string | null;
  error: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
};

/** Insert-or-update of one stage row by (run_id, stage); undefined fields keep their value on update. */
export type UpsertCreateCodebaseRunStageInput = {
  run_id: string;
  stage: CreateCodebaseRunStageKey;
  position: number;
  status: CreateCodebaseRunStageStatus;
  note?: string | null;
  error?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
};

/** Row in create_codebase_run_repos: what applying the setup preset did for one repo role. */
export type CreateCodebaseRunRepo = {
  id: string;
  run_id: string;
  role: string;
  role_name: string;
  status: CreateCodebaseRunRepoStatus;
  repo_name: string | null;
  repo_url: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
};

/** Insert-or-replace of one repo row by (run_id, role). */
export type UpsertCreateCodebaseRunRepoInput = {
  run_id: string;
  role: string;
  role_name: string;
  status: CreateCodebaseRunRepoStatus;
  repo_name: string | null;
  repo_url: string | null;
  error: string | null;
};
