import type {
  DataModelProposalContent,
  ProposalWarning,
  ProposedColumn,
  ProposedTable,
} from '../../model/data-model-proposal';
import type { IntrospectedColumn, IntrospectedTable, MigrationsSchema } from '../../model/schema-introspection';
import { normalizeProposal } from './normalize-proposal';
import type { DataModelVocabulary } from './types';

/** Tables every storage repo gets from the template; they are not part of the product's data model. */
const TEMPLATE_TABLES = new Set(['dispatcher_exposed_endpoints', 'express_dispatcher_exposed_endpoints']);

const AI_LEDGER_SUFFIX = /_(requests|responses|exchanges)$/;

export type MapIntrospectionInput = {
  schema: MigrationsSchema;
  vocabulary: DataModelVocabulary;
  /** e.g. "Luckee-Core/my-storage-express-server@main (abc1234)". */
  sourceLabel: string;
  /** Entity folder per table from the repo's existing src/model files (wins over the derived name). */
  entityByTable?: Record<string, string>;
};

export type MapIntrospectionResult = {
  content: DataModelProposalContent;
  /** Import notes (approximations, skipped migrations); lint findings are added by the caller. */
  notes: ProposalWarning[];
};

const note = (code: string, table: string, column: string, message: string): ProposalWarning => ({
  code,
  severity: 'warning',
  table,
  column,
  message,
  convention_key: '',
});

/** Singular kebab entity for a table name: post_items → post-item, responses → response, statuses → status. */
const entityFromTableName = (table: string): string => {
  const singular = table.endsWith('ies')
    ? `${table.slice(0, -3)}y`
    : /(ches|shes|xes|zes|sses|uses)$/.test(table)
      ? table.slice(0, -2)
      : table.endsWith('s') && !table.endsWith('ss')
        ? table.slice(0, -1)
        : table;
  return singular.replace(/_/g, '-');
};

/** `'default'::text` → `'default'`; other defaults are kept as Postgres prints them. */
const cleanDefault = (value: string): string => value.replace(/^('(?:[^']|'')*')::[a-z_ ]+(\[\])?$/i, '$1').trim();

/**
 * Picks the vocabulary type key for a Postgres column. Returns the key and, when the match is
 * approximate, why.
 */
const vocabularyType = (
  column: IntrospectedColumn,
  isEnum: boolean,
  keys: Set<string>,
): { key: string; approximation: string | null } => {
  const pick = (key: string, approximation: string | null = null) =>
    keys.has(key) ? { key, approximation } : { key: 'text', approximation: `no "${key}" type in the vocabulary; stored as text` };

  if (isEnum) return pick('enum');
  switch (column.udt_name) {
    case 'uuid':
      return pick('uuid');
    case 'text':
    case 'varchar':
    case 'bpchar':
    case 'citext':
      return pick('text', column.udt_name === 'text' ? null : `${column.udt_name} mapped to text`);
    case 'int2':
    case 'int4':
      return pick(column.name.endsWith('_cents') ? 'cents' : 'integer');
    case 'int8':
      return pick(column.name.endsWith('_cents') ? 'cents' : 'integer', 'bigint mapped to integer');
    case 'numeric':
      return pick('numeric');
    case 'float4':
    case 'float8':
      return pick('numeric', `${column.udt_name} mapped to numeric`);
    case 'bool':
      return pick('boolean');
    case 'date':
      return pick('date');
    case 'timestamptz':
      return pick('timestamptz');
    case 'timestamp':
      return pick('timestamptz', 'timestamp without time zone mapped to timestamptz');
    case 'jsonb':
      return pick('jsonb');
    case 'json':
      return pick('jsonb', 'json mapped to jsonb');
    case '_text':
    case '_varchar':
      return pick('text_array', column.udt_name === '_text' ? null : `${column.udt_name} mapped to text[]`);
    default:
      return { key: 'text', approximation: `${column.data_type} (${column.udt_name}) has no vocabulary type; stored as text` };
  }
};

const pickLifecycle = (table: IntrospectedTable, keys: Set<string>): string => {
  const has = (name: string, udt: string) => table.columns.some((column) => column.name === name && column.udt_name === udt);
  if (keys.has('deleted_at') && has('deleted_at', 'timestamptz')) return 'deleted_at';
  if (keys.has('is_active') && has('is_active', 'bool')) return 'is_active';
  return keys.has('hard_delete') ? 'hard_delete' : [...keys][0] ?? '';
};

/** Columns the lifecycle option adds by itself (so they are not listed twice). */
const LIFECYCLE_COLUMNS: Record<string, string> = { deleted_at: 'deleted_at', is_active: 'is_active' };

const pickArchetype = (table: IntrospectedTable, keys: Set<string>): string => {
  if (keys.has('ai_ledger') && AI_LEDGER_SUFFIX.test(table.name)) return 'ai_ledger';
  if (keys.has('owned_child') && table.foreign_keys.some((fk) => fk.on_delete === 'cascade')) return 'owned_child';
  return keys.has('entity') ? 'entity' : [...keys][0] ?? '';
};

/**
 * Turns the replayed schema of a project's storage migrations into proposal content: one table per
 * product table (template tables excluded), vocabulary types, enum values from CHECK constraints,
 * FKs with their delete rule, and the lifecycle/archetype that fits. The content goes through
 * normalizeProposal like AI output, so standard columns are dropped and tables come parents-first.
 */
export const mapIntrospectionToProposal = (input: MapIntrospectionInput): MapIntrospectionResult => {
  const { schema, vocabulary } = input;
  const typeKeys = new Set(vocabulary.column_type_keys);
  const lifecycleKeys = new Set(vocabulary.lifecycle_keys);
  const archetypeKeys = new Set(vocabulary.archetype_keys);
  const standard = vocabulary.standard_column_names;
  const notes: ProposalWarning[] = [];

  for (const skipped of schema.skipped) {
    notes.push(note('import_migration_skipped', '', '', `Migration ${skipped.name} was not replayed: ${skipped.reason}`));
  }

  const productTables = schema.tables.filter((table) => !TEMPLATE_TABLES.has(table.name));
  const excluded = schema.tables
    .filter((table) => TEMPLATE_TABLES.has(table.name))
    .map((table) => ({ name: table.name, reason: 'Created by the storage template (dispatcher catalog), not part of the product data model.' }));

  const tables: ProposedTable[] = productTables.map((table) => {
    for (const name of standard) {
      if (!table.columns.some((column) => column.name === name)) {
        notes.push(note('import_missing_standard_column', table.name, name, `Table has no ${name} column; generated code assumes every table has it.`));
      }
    }
    const idColumn = table.columns.find((column) => column.name === 'id');
    if (idColumn && idColumn.udt_name !== 'uuid') {
      notes.push(note('import_non_uuid_id', table.name, 'id', `id is ${idColumn.udt_name}, not uuid.`));
    }
    for (const columns of table.unique.filter((cols) => cols.length > 1)) {
      notes.push(note('import_composite_unique', table.name, columns[0], `UNIQUE (${columns.join(', ')}) spans several columns; the data model records only single-column uniques.`));
    }

    const lifecycle = pickLifecycle(table, lifecycleKeys);
    const lifecycleColumn = LIFECYCLE_COLUMNS[lifecycle];
    const indexedFirstColumns = new Set(table.indexes.map((cols) => cols[0]));

    const columns: ProposedColumn[] = table.columns
      .filter((column) => column.name !== lifecycleColumn)
      .map((column) => {
        const enumValues = table.enum_checks.find((check) => check.column === column.name)?.values ?? [];
        const { key, approximation } = vocabularyType(column, enumValues.length > 0, typeKeys);
        if (approximation && !standard.includes(column.name)) {
          notes.push(note('import_type_approximated', table.name, column.name, approximation));
        }
        const fk = table.foreign_keys.find((item) => item.column === column.name);
        return {
          name: column.name,
          type: key,
          nullable: column.nullable,
          default_sql: cleanDefault(column.default_sql),
          enum_values: enumValues,
          references_table: fk?.references_table ?? '',
          on_delete: fk?.on_delete ?? 'none',
          is_unique: table.unique.some((cols) => cols.length === 1 && cols[0] === column.name),
          is_indexed: indexedFirstColumns.has(column.name),
          description: '',
        };
      });

    return {
      name: table.name,
      entity: input.entityByTable?.[table.name] ?? entityFromTableName(table.name),
      archetype: pickArchetype(table, archetypeKeys),
      lifecycle,
      purpose: '',
      why_needed: `Imported from ${input.sourceLabel}.`,
      columns,
    };
  });

  const content = normalizeProposal(
    {
      summary: `Imported from ${input.sourceLabel}: ${tables.length} table${tables.length === 1 ? '' : 's'} from ${schema.applied.length} replayed migration file${schema.applied.length === 1 ? '' : 's'}.`,
      tables,
      excluded,
      open_questions: [],
      convention_gaps: [],
    },
    vocabulary,
  );
  return { content, notes };
};
