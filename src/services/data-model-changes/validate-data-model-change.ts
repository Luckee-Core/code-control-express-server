import type { ChangeVersion } from './compute-data-model-change';
import type { ChangeIssue, DataModelChangeSet } from './types';

const issue = (severity: ChangeIssue['severity'], table: string, column: string, message: string): ChangeIssue => ({
  severity,
  table,
  column,
  message,
});

/**
 * What must be fixed (errors) or checked (warnings) before change PRs open: renames that point at
 * nothing, entity renames, drops not confirmed, NOT NULL without a default on existing rows. Pure.
 */
export const validateDataModelChange = (
  change: DataModelChangeSet,
  baseline: ChangeVersion,
  target: ChangeVersion,
  options: { confirmDrops: boolean },
): ChangeIssue[] => {
  const issues: ChangeIssue[] = [];
  const baselineTables = new Map(baseline.tables.map((table) => [table.name, table]));

  for (const table of target.tables) {
    const previous = table.renamed_from?.trim();
    if (previous && previous !== table.name && !baselineTables.has(previous)) {
      issues.push(issue('warning', table.name, '', `renamed_from "${previous}" is not a table in delivered v${baseline.version}; treated as a new table.`));
    }
  }

  for (const tableChange of change.tables) {
    if (tableChange.kind === 'dropped') {
      if (!options.confirmDrops) {
        issues.push(issue('error', tableChange.table.name, '', `Drops table ${tableChange.table.name} and its data. Confirm drops to continue.`));
      }
      continue;
    }
    if (tableChange.kind === 'added') {
      for (const column of tableChange.columns) {
        if (column.references_table && !target.tables.some((table) => table.name === column.references_table)) {
          issues.push(issue('error', tableChange.table.name, column.name, `References ${column.references_table}, which is not in v${change.to_version}.`));
        }
      }
      continue;
    }

    const { table, before } = tableChange;
    if (table.entity !== before.entity) {
      issues.push(
        issue('error', table.name, '', `Entity changed from "${before.entity}" to "${table.entity}". Keep the entity (model folder and type names) when changing a delivered table.`),
      );
    }
    const beforeColumns = new Set(before.columns.map((column) => column.name));
    for (const column of table.columns) {
      const previous = column.renamed_from?.trim();
      if (previous && previous !== column.name && !beforeColumns.has(previous)) {
        issues.push(issue('warning', table.name, column.name, `renamed_from "${previous}" is not a column of ${before.name} in v${baseline.version}; treated as a new column.`));
      }
    }
    for (const columnChange of tableChange.columns) {
      const name = columnChange.column.name;
      if (columnChange.kind === 'dropped' && !options.confirmDrops) {
        issues.push(issue('error', table.name, name, `Drops column ${before.name}.${name} and its data. Confirm drops to continue.`));
      }
      if (columnChange.kind === 'added' && columnChange.column.not_null && !columnChange.column.default_sql) {
        issues.push(issue('error', table.name, name, `New NOT NULL column without a default: existing rows would fail. Give it a default or make it nullable.`));
      }
      if ((columnChange.kind === 'changed' || columnChange.kind === 'renamed') && columnChange.changed.includes('nullable') && columnChange.column.not_null && !columnChange.column.default_sql) {
        issues.push(issue('error', table.name, name, `Becomes NOT NULL without a default: rows with NULL would fail. Give it a default or keep it nullable.`));
      }
      if ((columnChange.kind === 'changed' || columnChange.kind === 'renamed') && columnChange.changed.includes('type')) {
        issues.push(issue('warning', table.name, name, `Type changes from ${columnChange.before.sql_type} to ${columnChange.column.sql_type}; existing values are cast with USING ${name}::${columnChange.column.sql_type}.`));
      }
      if ((columnChange.kind === 'changed' || columnChange.kind === 'renamed') && columnChange.changed.includes('enum_values')) {
        const removed = columnChange.before.enum_values.filter((value) => !columnChange.column.enum_values.includes(value));
        if (removed.length > 0) {
          issues.push(issue('warning', table.name, name, `Removes allowed values ${removed.join(', ')}: rows that still use them make the migration fail.`));
        }
      }
    }
  }
  return issues;
};
