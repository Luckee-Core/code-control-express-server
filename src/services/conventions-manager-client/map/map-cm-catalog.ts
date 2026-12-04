import type { ColumnType } from '../../../model/column-type';
import type { Convention } from '../../../model/convention';
import type { ConventionDomain } from '../../../model/convention-domain';
import type { ConventionExample } from '../../../model/convention-example';
import type { ConventionRole } from '../../../model/convention-role';
import type { ConventionSource } from '../../../model/convention-source';
import type { ConventionTopic } from '../../../model/convention-topic';
import type { CmConventionVocabularyEntry } from '../../../model/conventions-manager';
import type { LifecycleOption } from '../../../model/lifecycle-option';
import type { StandardColumn, StandardColumnSetBy } from '../../../model/standard-column';
import type { TableArchetype } from '../../../model/table-archetype';
import { compareByKeys } from '../../../utils/sort/compare-by-keys';
import type { ConventionsCatalog, ConventionsCatalogRows } from '../types';

/** The data_model vocabularies the import created, one per former code-control table. */
const VOCABULARY_KEYS = {
  columnTypes: 'column_types',
  standardColumns: 'standard_columns',
  lifecycleOptions: 'lifecycle_options',
  tableArchetypes: 'table_archetypes',
} as const;

const text = (value: unknown): string => (typeof value === 'string' ? value : value === null || value === undefined ? '' : String(value));

/**
 * Rows whose parent is missing are skipped with a warning instead of failing every read:
 * conventions-manager's domain and role list endpoints only return active rows.
 */
const skipOrphans = <T>(label: string, rows: (T | null)[]): T[] => {
  const kept = rows.filter((row): row is T => row !== null);
  if (kept.length < rows.length) console.warn(`⚠️ [conventions-manager-catalog] skipped ${rows.length - kept.length} ${label} whose domain, topic or role is inactive or missing`);
  return kept;
};

/**
 * Maps conventions-manager's rows to code-control's key-based convention types, reversing the
 * import (scripts/import-from-code-control/map-*.ts in conventions-manager storage), and sorts each
 * list exactly like code-control storage's list queries so rendered context text is identical.
 */
export const mapCmCatalog = (rows: ConventionsCatalogRows, loadedAt: number): ConventionsCatalog => {
  const domainKeyById = new Map(rows.domains.map((row) => [row.id, row.key]));
  const domainIdByKey = new Map(rows.domains.map((row) => [row.key, row.id]));
  const topicKeyById = new Map(rows.topics.map((row) => [row.id, row.key]));
  const topicSortByKey = new Map(rows.topics.map((row) => [row.key, row.sort_order]));
  const roleKeyById = new Map(rows.codebaseRoles.map((row) => [row.id, row.key]));
  const roleIdByKey = new Map(rows.codebaseRoles.map((row) => [row.key, row.id]));

  // ORDER BY sort_order, key
  const domains: ConventionDomain[] = rows.domains
    .map((row) => ({ key: row.key, name: row.name, description: row.description, sort_order: row.sort_order, created_at: row.created_at, updated_at: row.updated_at }))
    .sort(compareByKeys((row) => [{ value: row.sort_order }, { value: row.key }]));

  // ORDER BY domain_key, sort_order, key
  const topics: ConventionTopic[] = skipOrphans(
    'topics',
    rows.topics.map((row) => {
      const domainKey = domainKeyById.get(row.convention_domain_id);
      if (domainKey === undefined) return null;
      return { key: row.key, domain_key: domainKey, name: row.name, description: row.description, sort_order: row.sort_order, created_at: row.created_at, updated_at: row.updated_at };
    }),
  ).sort(compareByKeys((row) => [{ value: row.domain_key }, { value: row.sort_order }, { value: row.key }]));

  // ORDER BY c.domain_key, t.sort_order, c.sort_order, c.key
  const conventions: Convention[] = skipOrphans(
    'conventions',
    rows.conventions.map((row) => {
      const domainKey = domainKeyById.get(row.convention_domain_id);
      const topicKey = topicKeyById.get(row.convention_topic_id);
      if (domainKey === undefined || topicKey === undefined) return null;
      return {
      id: row.id,
      key: row.key,
      domain_key: domainKey,
      topic_key: topicKey,
      title: row.title,
      statement: row.statement,
      rationale: row.rationale,
      severity: row.severity,
      status: row.status,
      check_kind: row.check_kind,
      check_config: (row.check_config_json as Record<string, unknown> | null) ?? null,
      sort_order: row.sort_order,
      created_at: row.created_at,
      updated_at: row.updated_at,
      };
    }),
  ).sort(
      compareByKeys((row) => [{ value: row.domain_key }, { value: topicSortByKey.get(row.topic_key) }, { value: row.sort_order }, { value: row.key }]),
    );

  // ORDER BY convention_id, role_key
  const roles: ConventionRole[] = skipOrphans(
    'role links',
    rows.conventionRoles.map((row) => {
      const roleKey = roleKeyById.get(row.codebase_role_id);
      return roleKey === undefined ? null : { convention_id: row.convention_id, role_key: roleKey, created_at: row.created_at };
    }),
  ).sort(compareByKeys((row) => [{ value: row.convention_id }, { value: row.role_key }]));

  // ORDER BY convention_id, kind, sort_order, title
  const examples: ConventionExample[] = rows.examples
    .map((row) => ({
      id: row.id,
      convention_id: row.convention_id,
      title: row.title,
      kind: row.is_correct ? ('correct' as const) : ('incorrect' as const),
      language: row.language,
      path_hint: row.file_path_hint,
      code: row.code,
      note: row.note ?? '',
      sort_order: row.sort_order,
      created_at: row.created_at,
      updated_at: row.updated_at,
    }))
    .sort(compareByKeys((row) => [{ value: row.convention_id }, { value: row.kind }, { value: row.sort_order }, { value: row.title }]));

  // ORDER BY convention_id, repo, adr_path. copy/variant counts that were null in code-control were
  // imported as 1 and 0, so they come back as numbers (display only; not in rendered context).
  const sources: ConventionSource[] = rows.sources
    .map((row) => ({
      id: row.id,
      convention_id: row.convention_id,
      repo: row.repo_full_name,
      adr_path: row.doc_path ?? '',
      excerpt: row.excerpt ?? '',
      copy_count: row.copies_found_count,
      variant_count: row.variants_found_count,
      created_at: row.created_at,
      updated_at: row.updated_at,
    }))
    .sort(compareByKeys((row) => [{ value: row.convention_id }, { value: row.repo }, { value: row.adr_path }]));

  const dataModelDomainId = domainIdByKey.get('data_model');
  const entriesFor = (vocabularyKey: string): CmConventionVocabularyEntry[] => {
    const vocabulary = rows.vocabularies.find((row) => row.key === vocabularyKey && row.convention_domain_id === dataModelDomainId);
    return vocabulary ? rows.vocabularyEntries.filter((row) => row.convention_vocabulary_id === vocabulary.id) : [];
  };
  const bySortThenKey = compareByKeys((row: { sort_order: number; key: string }) => [{ value: row.sort_order }, { value: row.key }]);

  const columnTypes: ColumnType[] = entriesFor(VOCABULARY_KEYS.columnTypes)
    .map((row) => ({
      key: row.key,
      name: row.name,
      sql_type: text(row.details_json.sql_type),
      ts_type: text(row.details_json.ts_type),
      when_to_use: row.when_to_use ?? '',
      avoid_when: row.when_to_avoid ?? '',
      is_active: row.is_active,
      sort_order: row.sort_order,
      created_at: row.created_at,
      updated_at: row.updated_at,
    }))
    .sort(bySortThenKey);

  // standard_columns used `name` as its key column; ORDER BY sort_order, name
  const standardColumns: StandardColumn[] = entriesFor(VOCABULARY_KEYS.standardColumns)
    .map((row) => ({
      name: row.key,
      sql_definition: text(row.details_json.sql_definition),
      ts_type: text(row.details_json.ts_type),
      set_by: text(row.details_json.set_by) as StandardColumnSetBy,
      description: row.description,
      sort_order: row.sort_order,
      created_at: row.created_at,
      updated_at: row.updated_at,
    }))
    .sort(compareByKeys((row) => [{ value: row.sort_order }, { value: row.name }]));

  const lifecycleOptions: LifecycleOption[] = entriesFor(VOCABULARY_KEYS.lifecycleOptions)
    .map((row) => ({
      key: row.key,
      name: row.name,
      columns_sql: text(row.details_json.columns_sql),
      read_filter: text(row.details_json.read_filter),
      when_to_use: row.when_to_use ?? '',
      sort_order: row.sort_order,
      created_at: row.created_at,
      updated_at: row.updated_at,
    }))
    .sort(bySortThenKey);

  const tableArchetypes: TableArchetype[] = entriesFor(VOCABULARY_KEYS.tableArchetypes)
    .map((row) => ({
      key: row.key,
      name: row.name,
      description: row.description,
      naming_pattern: text(row.details_json.naming_pattern),
      required_columns: Array.isArray(row.details_json.required_columns) ? row.details_json.required_columns : [],
      when_to_use: row.when_to_use ?? '',
      example_tables: Array.isArray(row.details_json.example_tables) ? row.details_json.example_tables.map(String) : [],
      sort_order: row.sort_order,
      created_at: row.created_at,
      updated_at: row.updated_at,
    }))
    .sort(bySortThenKey);

  return {
    loadedAt,
    domains,
    topics,
    conventions,
    conventionById: new Map(conventions.map((row) => [row.id, row])),
    roles,
    examples,
    sources,
    columnTypes,
    standardColumns,
    lifecycleOptions,
    tableArchetypes,
    domainKeyById,
    domainIdByKey,
    topicKeyById,
    roleKeyById,
    roleIdByKey,
  };
};
