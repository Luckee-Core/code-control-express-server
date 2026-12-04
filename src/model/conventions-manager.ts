/**
 * Rows as conventions-manager's API returns them (GET /api/data/{table}). code-control maps them to
 * its own key-based convention types in src/services/conventions-manager-client/map/ (ADR 013).
 * Field names follow conventions-manager's model; only the fields code-control reads are listed.
 */

export type CmConventionDomain = {
  id: string;
  key: string;
  name: string;
  description: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type CmConventionTopic = {
  id: string;
  convention_domain_id: string;
  key: string;
  name: string;
  description: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type CmCodebaseRole = {
  id: string;
  key: string;
  name: string;
  description: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type CmConvention = {
  id: string;
  key: string;
  convention_domain_id: string;
  convention_topic_id: string;
  title: string;
  statement: string;
  rationale: string;
  severity: 'must' | 'should' | 'avoid' | 'never';
  status: 'draft' | 'active' | 'deprecated';
  check_kind: 'none' | 'proposal' | 'sql' | 'file_path';
  check_config_json: Record<string, unknown> | unknown[] | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type CmConventionCodebaseRole = {
  id: string;
  convention_id: string;
  codebase_role_id: string;
  created_at: string;
  updated_at: string;
};

export type CmConventionExample = {
  id: string;
  convention_id: string;
  title: string;
  is_correct: boolean;
  language: 'sql' | 'ts' | 'tsx' | 'json' | 'text';
  file_path_hint: string | null;
  code: string;
  note: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type CmConventionSource = {
  id: string;
  convention_id: string;
  repo_full_name: string;
  doc_path: string | null;
  excerpt: string | null;
  copies_found_count: number;
  variants_found_count: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type CmConventionVocabulary = {
  id: string;
  convention_domain_id: string;
  key: string;
  name: string;
  description: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type CmConventionVocabularyEntry = {
  id: string;
  convention_vocabulary_id: string;
  key: string;
  name: string;
  description: string;
  when_to_use: string | null;
  when_to_avoid: string | null;
  details_json: Record<string, unknown>;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type CmConventionChangeOrigin = 'manual' | 'migration' | 'change_request' | 'agent';

export type CmConventionChange = {
  id: string;
  convention_id: string | null;
  convention_key: string;
  convention_domain_id: string;
  codebase_role_keys: string[];
  change_type: string;
  changed_fields: string[];
  before_json: Record<string, unknown> | unknown[] | null;
  after_json: Record<string, unknown> | unknown[] | null;
  reason: string;
  origin: CmConventionChangeOrigin;
  source_app: string;
  source_record_external_id: string | null;
  convention_change_request_id: string | null;
  convention_snapshot_id: string | null;
  applied_at: string;
  created_at: string;
  updated_at: string;
};

export type CmConventionSnapshot = {
  id: string;
  convention_domain_id: string;
  codebase_role_id: string;
  content: string;
  content_hash: string;
  convention_keys: string[];
  convention_count: number;
  format_version: number;
  created_at: string;
  updated_at: string;
};

export type CmConventionSnapshotFetch = {
  id: string;
  convention_snapshot_id: string;
  consumer_app: string;
  consumer_record_external_id: string | null;
  fetched_at: string;
  created_at: string;
  updated_at: string;
};

export type CmConventionChangeRequestKind =
  | 'new_convention'
  | 'refine'
  | 'deprecate'
  | 'change_severity'
  | 'change_roles'
  | 'add_example'
  | 'change_example';

export type CmConventionChangeRequest = {
  id: string;
  source_app: string;
  source_record_external_id: string | null;
  kind: CmConventionChangeRequestKind;
  cited_convention_key: string | null;
  convention_domain_id: string;
  codebase_role_keys: string[];
  proposed_title: string | null;
  proposed_statement: string | null;
  proposed_rationale: string | null;
  proposed_severity: 'must' | 'should' | 'avoid' | 'never' | null;
  evidence_json: unknown[] | Record<string, unknown>;
  received_at: string;
  status: 'pending' | 'in_review' | 'accepted' | 'rejected' | 'superseded' | 'withdrawn';
  agent_verdict: 'new' | 'refines' | 'conflicts' | 'duplicate' | 'wrong_scope' | null;
  agent_reasoning: string | null;
  compared_convention_keys: string[];
  agent_reviewed_at: string | null;
  owner_verdict: 'new' | 'refines' | 'conflicts' | 'duplicate' | 'wrong_scope' | null;
  owner_note: string | null;
  created_at: string;
  updated_at: string;
};
