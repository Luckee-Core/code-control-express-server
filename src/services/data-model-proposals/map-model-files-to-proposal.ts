import type {
  DataModelProposalContent,
  ProposalWarning,
  ProposedColumn,
  ProposedTable,
} from '../../model/data-model-proposal';
import { normalizeProposal } from './normalize-proposal';
import type { ParsedModel, ParsedModelField } from './parse-model-file';
import type { DataModelVocabulary } from './types';

/** Tables every storage repo gets from the template; they are not part of the product's data model. */
const TEMPLATE_TABLES = new Set(['dispatcher_exposed_endpoints', 'express_dispatcher_exposed_endpoints']);

const AI_LEDGER_SUFFIX = /_(requests|responses|exchanges)$/;

/** Lifecycle option → the column it adds itself (so it is not listed twice). */
const LIFECYCLE_COLUMN: Record<string, string> = { deleted_at: 'deleted_at', is_active: 'is_active' };

export type MapModelFilesInput = {
  models: ParsedModel[];
  vocabulary: DataModelVocabulary;
  /** e.g. "Luckee-Core/my-storage-express-server@main (abc1234)". */
  sourceLabel: string;
};

export type MapModelFilesResult = {
  content: DataModelProposalContent;
  /** What the model files cannot say (defaults, FK delete rules) and approximations. */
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

/** Names a `{x}_id` column may point at: the table name, or the singular entity in snake case. */
const tableKeys = (model: ParsedModel): string[] => [model.table, model.entity.replace(/-/g, '_')];

/**
 * Vocabulary type for a model field. Model files only carry TS types, so string columns are told apart
 * by name (the conventions' naming rules): *_at → timestamptz, *_date / date → date, a *_id that names
 * another table → uuid. Returns the key and, when it is a guess worth checking, why.
 */
const vocabularyType = (
  field: ParsedModelField,
  references: string,
  keys: Set<string>,
): { key: string; approximation: string | null } => {
  const pick = (key: string, approximation: string | null = null) =>
    keys.has(key) ? { key, approximation } : { key: 'text', approximation: `no "${key}" type in the vocabulary; stored as text` };
  const type = field.ts_type.replace(/\s+/g, ' ');

  if (field.enum_values.length > 0) return pick('enum');
  if (type === 'boolean') return pick('boolean');
  if (type === 'number') return pick(field.name.endsWith('_cents') ? 'cents' : 'integer');
  if (type === 'string[]' || type === 'Array<string>') return pick('text_array');
  if (/^(Record<|unknown|object|\{|.*\[\]$)/.test(type)) return pick('jsonb');
  if (type === 'string') {
    if (references) return pick('uuid');
    if (field.name.endsWith('_at')) return pick('timestamptz');
    if (field.name === 'date' || field.name.endsWith('_date') || field.name.endsWith('_on')) return pick('date');
    return pick('text');
  }
  return { key: 'text', approximation: `TS type ${type} has no vocabulary type; stored as text` };
};

const pickLifecycle = (model: ParsedModel, keys: Set<string>): string => {
  const has = (name: string, type: string) => model.fields.some((field) => field.name === name && field.ts_type === type);
  if (keys.has('deleted_at') && has('deleted_at', 'string')) return 'deleted_at';
  if (keys.has('is_active') && has('is_active', 'boolean')) return 'is_active';
  return keys.has('hard_delete') ? 'hard_delete' : [...keys][0] ?? '';
};

const pickArchetype = (model: ParsedModel, hasParent: boolean, keys: Set<string>): string => {
  if (keys.has('ai_ledger') && AI_LEDGER_SUFFIX.test(model.table)) return 'ai_ledger';
  if (keys.has('owned_child') && hasParent) return 'owned_child';
  return keys.has('entity') ? 'entity' : [...keys][0] ?? '';
};

/**
 * Turns the row types read from a repo's src/model files into proposal content: one table per
 * `Row in {table}` type (template tables excluded), fields mapped to vocabulary types, enum values
 * from literal unions, nullability from `| null`, descriptions from field docs, and FKs from `*_id`
 * fields that name another imported table. Model files do not record SQL defaults, FK delete rules,
 * uniques or indexes; those are left empty and listed as notes. The result goes through
 * normalizeProposal like AI output (standard columns dropped, parents first).
 */
export const mapModelFilesToProposal = (input: MapModelFilesInput): MapModelFilesResult => {
  const { vocabulary } = input;
  const typeKeys = new Set(vocabulary.column_type_keys);
  const lifecycleKeys = new Set(vocabulary.lifecycle_keys);
  const archetypeKeys = new Set(vocabulary.archetype_keys);
  const standard = vocabulary.standard_column_names;
  const notes: ProposalWarning[] = [];

  const seen = new Set<string>();
  const models = input.models.filter((model) => {
    if (seen.has(model.table)) {
      notes.push(note('import_duplicate_model', model.table, '', `More than one model file documents ${model.table}; using the first.`));
      return false;
    }
    seen.add(model.table);
    return true;
  });
  const productModels = models.filter((model) => !TEMPLATE_TABLES.has(model.table));
  const excluded = models
    .filter((model) => TEMPLATE_TABLES.has(model.table))
    .map((model) => ({ name: model.table, reason: 'Created by the storage template (dispatcher catalog), not part of the product data model.' }));

  const tableByKey = new Map<string, string>();
  for (const model of productModels) for (const key of tableKeys(model)) tableByKey.set(key, model.table);
  const referencesFor = (model: ParsedModel, field: ParsedModelField): string => {
    if (!field.name.endsWith('_id') || field.name === 'id') return '';
    const target = tableByKey.get(field.name.slice(0, -3));
    if (target && target !== model.table) return target;
    // e.g. request_id on rewrite_text_ai_responses → rewrite_text_ai_requests (same prefix).
    const prefix = model.table.replace(/_[a-z0-9]+$/, '');
    return tableByKey.get(`${prefix}_${field.name.slice(0, -3)}s`) ?? tableByKey.get(`${prefix}_${field.name.slice(0, -3)}`) ?? '';
  };

  const tables: ProposedTable[] = productModels.map((model) => {
    for (const name of standard) {
      if (!model.fields.some((field) => field.name === name)) {
        notes.push(note('import_missing_standard_column', model.table, '', `Model has no ${name} field; generated code assumes every table has it.`));
      }
    }
    const lifecycle = pickLifecycle(model, lifecycleKeys);
    const lifecycleColumn = LIFECYCLE_COLUMN[lifecycle];
    const withDefault: string[] = [];
    const references: string[] = [];

    const columns: ProposedColumn[] = model.fields
      .filter((field) => field.name !== lifecycleColumn && !standard.includes(field.name))
      .map((field) => {
        const referencesTable = referencesFor(model, field);
        const { key, approximation } = vocabularyType(field, referencesTable, typeKeys);
        if (approximation) notes.push(note('import_type_approximated', model.table, field.name, approximation));
        if (!field.nullable && field.optional_on_create && !referencesTable && key !== 'boolean' && key !== 'text_array') withDefault.push(field.name);
        if (referencesTable) references.push(`${field.name} → ${referencesTable}`);
        return {
          name: field.name,
          type: key,
          nullable: field.nullable,
          default_sql: '',
          enum_values: field.enum_values,
          references_table: referencesTable,
          on_delete: 'none',
          is_unique: false,
          is_indexed: false,
          description: field.description,
        };
      });

    // One table-level note for what model files cannot record (shown above the table, not inside a row).
    const unknowns = [
      withDefault.length > 0 ? `defaults for ${withDefault.join(', ')} (optional on create, so the repo sets one)` : '',
      references.length > 0 ? `delete rules for ${references.join(', ')} (references read from *_id names)` : '',
    ].filter(Boolean);
    if (unknowns.length > 0) {
      notes.push(note('import_unknown_in_model_files', model.table, '', `Not recorded in model files: ${unknowns.join('; ')}. The repo's migrations have them; set them here only if you change them.`));
    }

    return {
      name: model.table,
      entity: model.entity,
      archetype: pickArchetype(model, references.length > 0, archetypeKeys),
      lifecycle,
      purpose: model.purpose,
      why_needed: `Imported from ${input.sourceLabel} (src/model/${model.entity}).`,
      columns,
    };
  });

  const content = normalizeProposal(
    {
      summary: `Imported from the model files in ${input.sourceLabel}: ${tables.length} table${tables.length === 1 ? '' : 's'}.`,
      tables,
      excluded,
      open_questions: [],
      convention_gaps: [],
    },
    vocabulary,
  );
  return { content, notes };
};
