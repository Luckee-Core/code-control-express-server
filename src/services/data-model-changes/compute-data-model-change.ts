import type { DataModelProposal, ProposedTable } from '../../model/data-model-proposal';
import type { CodegenVocabulary } from '../codegen';
import type { RenderColumn } from '../codegen/types';
import { buildRenderColumns } from '../codegen/build-render-columns';
import type { ColumnChange, ColumnChangeField, DataModelChangeSet, TableChange } from './types';

/** A version as the change needs it: content plus where it came from. */
export type ChangeVersion = Pick<DataModelProposal, 'version' | 'origin'> & { tables: ProposedTable[] };

const sameList = (a: string[], b: string[]): boolean => a.length === b.length && a.every((value, index) => value === b[index]);

/**
 * Fields that differ between the delivered and the new column. Imported baselines do not know
 * defaults, delete rules, uniques or indexes (model files do not record them): there an empty
 * baseline value only counts as changed when the new version sets one.
 */
const changedFields = (
  before: RenderColumn,
  after: RenderColumn,
  tableRenames: Map<string, string>,
  importedBaseline: boolean,
): ColumnChangeField[] => {
  const fields: ColumnChangeField[] = [];
  if (before.sql_type !== after.sql_type) fields.push('type');
  if (before.not_null !== after.not_null) fields.push('nullable');
  if (before.default_sql !== after.default_sql && !(importedBaseline && !after.default_sql)) fields.push('default_sql');
  if (!sameList(before.enum_values, after.enum_values)) fields.push('enum_values');
  const beforeTarget = tableRenames.get(before.references_table) ?? before.references_table;
  if (beforeTarget !== after.references_table) fields.push('references_table');
  if (after.references_table && before.on_delete !== after.on_delete && !(importedBaseline && after.on_delete === 'none')) {
    fields.push('on_delete');
  }
  if (before.is_unique !== after.is_unique && !(importedBaseline && !after.is_unique)) fields.push('is_unique');
  if (before.is_indexed !== after.is_indexed && !(importedBaseline && !after.is_indexed)) fields.push('is_indexed');
  return fields;
};

/** Pairs each new item with its delivered one: by renamed_from (when that name is delivered and the new name is not), else by name. */
const matchByName = <T extends { name: string; renamed_from?: string }, B extends { name: string }>(
  baseline: B[],
  target: T[],
): { pairs: Array<{ before: B; after: T; renamed: boolean }>; added: T[]; dropped: B[] } => {
  const byName = new Map(baseline.map((item) => [item.name, item]));
  const used = new Set<string>();
  const pairs: Array<{ before: B; after: T; renamed: boolean }> = [];
  const added: T[] = [];
  for (const item of target) {
    const previous = item.renamed_from?.trim();
    const renamedFrom = previous && previous !== item.name && byName.has(previous) && !byName.has(item.name) ? previous : '';
    const match = byName.get(renamedFrom || item.name);
    if (match && !used.has(match.name)) {
      used.add(match.name);
      pairs.push({ before: match, after: item, renamed: Boolean(renamedFrom) });
    } else {
      added.push(item);
    }
  }
  return { pairs, added, dropped: baseline.filter((item) => !used.has(item.name)) };
};

/**
 * The change from the delivered version to a new one: tables and columns added, dropped, renamed
 * (via renamed_from) or changed. Columns are compared resolved (buildRenderColumns), so lifecycle
 * columns and vocabulary types/defaults compare as SQL. Pure.
 */
export const computeDataModelChange = (
  baseline: ChangeVersion,
  target: ChangeVersion,
  vocabulary: CodegenVocabulary,
): DataModelChangeSet => {
  const importedBaseline = baseline.origin === 'import';
  const tableMatch = matchByName(baseline.tables, target.tables);
  const tableRenames = new Map(
    tableMatch.pairs.filter((pair) => pair.renamed).map((pair) => [pair.before.name, pair.after.name] as const),
  );

  const tables: TableChange[] = [];
  for (const { before, after, renamed } of tableMatch.pairs) {
    const beforeColumns = buildRenderColumns(before, vocabulary);
    const afterColumns = buildRenderColumns(after, vocabulary);
    const renamedFromByName = new Map(after.columns.map((column) => [column.name, column.renamed_from ?? '']));
    const columnMatch = matchByName(
      beforeColumns,
      afterColumns.map((column) => ({ ...column, renamed_from: renamedFromByName.get(column.name) ?? '' })),
    );
    const columns: ColumnChange[] = [];
    for (const pair of columnMatch.pairs) {
      const { renamed_from: _ignored, ...column } = pair.after;
      const changed = changedFields(pair.before, column, tableRenames, importedBaseline);
      if (pair.renamed) columns.push({ kind: 'renamed', from: pair.before.name, column, before: pair.before, changed });
      else if (changed.length > 0) columns.push({ kind: 'changed', column, before: pair.before, changed });
    }
    for (const item of columnMatch.added) {
      const { renamed_from: _ignored, ...column } = item;
      columns.push({ kind: 'added', column });
    }
    for (const column of columnMatch.dropped) columns.push({ kind: 'dropped', column });

    const lifecycleChanged = before.lifecycle !== after.lifecycle;
    if (renamed || lifecycleChanged || columns.length > 0) {
      tables.push({
        kind: 'changed',
        table: after,
        before,
        renamed_from: renamed ? before.name : null,
        lifecycle_changed: lifecycleChanged,
        columns,
      });
    }
  }
  for (const table of tableMatch.added) tables.push({ kind: 'added', table, columns: buildRenderColumns(table, vocabulary) });
  for (const table of tableMatch.dropped) tables.push({ kind: 'dropped', table, columns: buildRenderColumns(table, vocabulary) });

  const hasDrops = tables.some(
    (change) => change.kind === 'dropped' || (change.kind === 'changed' && change.columns.some((column) => column.kind === 'dropped')),
  );
  return { from_version: baseline.version, to_version: target.version, tables, has_drops: hasDrops, is_empty: tables.length === 0 };
};
