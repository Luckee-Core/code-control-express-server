import type { ConventionChange, ConventionChangeSourceType, ConventionChangeType } from '../../../model/convention-change';
import type { CmConventionChange, CmConventionChangeOrigin } from '../../../model/conventions-manager';
import type { ConventionsCatalog } from '../types';

/** conventions-manager origin → code-control source_type. The import folded several agent types into `agent`. */
const SOURCE_TYPE_BY_ORIGIN: Record<CmConventionChangeOrigin, ConventionChangeSourceType> = {
  manual: 'manual',
  migration: 'migration',
  change_request: 'reviewer',
  agent: 'convention_agent',
};

/** conventions-manager uses past tense for example changes; code-control uses present tense. */
const CHANGE_TYPE_RENAMES: Record<string, ConventionChangeType> = {
  example_added: 'example_add',
  example_updated: 'example_update',
  example_removed: 'example_remove',
};

/** conventions-manager column names → code-control field names in changed_fields and before/after. */
const FIELD_RENAMES: Record<string, string> = {
  convention_domain_id: 'domain_key',
  convention_topic_id: 'topic_key',
  check_config_json: 'check_config',
  is_correct: 'kind',
  file_path_hint: 'path_hint',
};

type Json = Record<string, unknown>;

/**
 * Rows written by conventions-manager store its own row shape in before/after; translate them to
 * code-control's convention or example shape (imported history is already code-control-shaped).
 */
const translateValues = (value: CmConventionChange['before_json'], catalog: ConventionsCatalog): Json | null => {
  if (value === null || Array.isArray(value)) return null;
  const source = value as Json;
  if (!('convention_topic_id' in source) && !('is_correct' in source)) return source;
  const result: Json = {};
  for (const [field, fieldValue] of Object.entries(source)) {
    if (field === 'convention_domain_id') result.domain_key = catalog.domainKeyById.get(String(fieldValue)) ?? fieldValue;
    else if (field === 'convention_topic_id') result.topic_key = catalog.topicKeyById.get(String(fieldValue)) ?? fieldValue;
    else if (field === 'check_config_json') result.check_config = fieldValue;
    else if (field === 'is_correct') result.kind = fieldValue ? 'correct' : 'incorrect';
    else if (field === 'file_path_hint') result.path_hint = fieldValue;
    else if (field === 'note') result.note = fieldValue ?? '';
    else result[field] = fieldValue;
  }
  return result;
};

/**
 * Maps a conventions-manager convention_changes row to code-control's ConventionChange. Everything in
 * conventions-manager's ledger is applied; proposals live there as convention_change_requests.
 * Also carries snapshot_id_after (an untyped column local storage returns) for exact parity.
 */
export const mapCmChange = (row: CmConventionChange, catalog: ConventionsCatalog): ConventionChange =>
  Object.assign(mapLedgerFields(row, catalog), { snapshot_id_after: row.convention_snapshot_id });

const mapLedgerFields = (row: CmConventionChange, catalog: ConventionsCatalog): ConventionChange => ({
  id: row.id,
  convention_id: row.convention_id,
  convention_key: row.convention_key,
  domain_key: catalog.domainKeyById.get(row.convention_domain_id) ?? row.convention_domain_id,
  role_keys: row.codebase_role_keys ?? [],
  change_type: CHANGE_TYPE_RENAMES[row.change_type] ?? (row.change_type as ConventionChangeType),
  changed_fields: (row.changed_fields ?? []).map((field) => FIELD_RENAMES[field] ?? field),
  before: translateValues(row.before_json, catalog),
  after: translateValues(row.after_json, catalog),
  reason: row.reason,
  source_type: SOURCE_TYPE_BY_ORIGIN[row.origin] ?? 'manual',
  source_id: row.source_record_external_id,
  status: 'applied',
  verdict: null,
  cited_key: null,
  applied_at: row.applied_at,
  created_at: row.created_at,
  updated_at: row.updated_at,
});
