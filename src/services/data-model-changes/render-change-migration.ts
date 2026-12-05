import type { RenderColumn } from '../codegen/types';
import { indexName, toIdentifier } from '../codegen/naming';
import type { ColumnChange, ColumnChangeField, DataModelChangeSet, TableChange } from './types';

const ON_DELETE_SQL: Record<RenderColumn['on_delete'], string> = {
  none: '',
  cascade: ' ON DELETE CASCADE',
  set_null: ' ON DELETE SET NULL',
  restrict: ' ON DELETE RESTRICT',
};

const quoteValue = (value: string): string => `'${value.replace(/'/g, "''")}'`;

/** Postgres's default name for an inline column constraint: {table}_{column}_{suffix}. */
const constraintName = (table: string, column: string, suffix: 'fkey' | 'check' | 'key'): string =>
  toIdentifier(`${table}_${column}_${suffix}`);

/** Drops a column constraint under its name before and after a table/column rename (renames keep old names). */
const dropConstraint = (table: string, names: Set<string>): string[] =>
  [...names].map((name) => `ALTER TABLE ${table} DROP CONSTRAINT IF EXISTS ${name};`);

const addColumnSql = (column: RenderColumn): string => {
  const parts = [column.name, column.sql_type];
  if (column.default_sql) parts.push(`DEFAULT ${column.default_sql}`);
  if (column.not_null) parts.push('NOT NULL');
  return parts.join(' ');
};

export type RenderedChangeMigration = { path: string; sql: string };

/**
 * ALTER statements for a change, in a safe order: table renames, column renames, new columns, column
 * changes, constraints (FK with ON DELETE, enum CHECK, UNIQUE), indexes, then confirmed drops.
 * New tables are not here: their CREATE TABLE migrations come from the codegen templates. Constraint
 * names follow Postgres's defaults for inline constraints, and both the old and new name are dropped
 * because renames keep constraint names. No SQL functions or triggers (ADR 010). Pure.
 */
export const renderChangeMigration = (change: DataModelChangeSet, path: string): RenderedChangeMigration => {
  const renames: string[] = [];
  const columnRenames: string[] = [];
  const adds: string[] = [];
  const alters: string[] = [];
  const constraints: string[] = [];
  const indexes: string[] = [];
  const dropColumns: string[] = [];
  const dropTables: string[] = [];
  const summary: string[] = [];

  const changed = change.tables.filter((item): item is Extract<TableChange, { kind: 'changed' }> => item.kind === 'changed');
  for (const tableChange of changed) {
    const table = tableChange.table.name;
    const oldTable = tableChange.renamed_from ?? table;
    if (tableChange.renamed_from) {
      renames.push(`ALTER TABLE IF EXISTS ${oldTable} RENAME TO ${table};`);
      summary.push(`- rename table ${oldTable} → ${table}`);
    }

    for (const columnChange of tableChange.columns) {
      const column = columnChange.column;
      const oldColumn = columnChange.kind === 'renamed' ? columnChange.from : column.name;
      const names = (suffix: 'fkey' | 'check' | 'key') =>
        new Set([
          constraintName(oldTable, oldColumn, suffix),
          constraintName(table, oldColumn, suffix),
          constraintName(table, column.name, suffix),
        ]);

      if (columnChange.kind === 'dropped') {
        dropColumns.push(`ALTER TABLE ${table} DROP COLUMN IF EXISTS ${column.name};`);
        summary.push(`- drop column ${table}.${column.name}`);
        continue;
      }
      if (columnChange.kind === 'renamed') {
        columnRenames.push(`ALTER TABLE ${table} RENAME COLUMN ${oldColumn} TO ${column.name};`);
        summary.push(`- rename column ${table}.${oldColumn} → ${column.name}`);
      }

      const added = columnChange.kind === 'added';
      const fields = added ? null : new Set((columnChange as Extract<ColumnChange, { changed: unknown }>).changed);
      const touched = (field: ColumnChangeField) => added || Boolean(fields?.has(field));
      if (added) {
        adds.push(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${addColumnSql(column)};`);
        summary.push(`- add column ${table}.${column.name}`);
      } else if (fields && fields.size > 0) {
        summary.push(`- change ${table}.${column.name}: ${[...fields].join(', ')}`);
        if (fields.has('type')) {
          alters.push(`ALTER TABLE ${table} ALTER COLUMN ${column.name} TYPE ${column.sql_type} USING ${column.name}::${column.sql_type};`);
        }
        if (fields.has('nullable')) {
          alters.push(`ALTER TABLE ${table} ALTER COLUMN ${column.name} ${column.not_null ? 'SET' : 'DROP'} NOT NULL;`);
        }
        if (fields.has('default_sql')) {
          alters.push(
            column.default_sql
              ? `ALTER TABLE ${table} ALTER COLUMN ${column.name} SET DEFAULT ${column.default_sql};`
              : `ALTER TABLE ${table} ALTER COLUMN ${column.name} DROP DEFAULT;`,
          );
        }
      }

      if (touched('references_table') || touched('on_delete')) {
        if (!added) constraints.push(...dropConstraint(table, names('fkey')));
        if (column.references_table) {
          constraints.push(
            `ALTER TABLE ${table} ADD CONSTRAINT ${constraintName(table, column.name, 'fkey')} FOREIGN KEY (${column.name}) REFERENCES ${column.references_table}(id)${ON_DELETE_SQL[column.on_delete]};`,
          );
        }
      }
      if (touched('enum_values')) {
        if (!added) constraints.push(...dropConstraint(table, names('check')));
        if (column.enum_values.length > 0) {
          constraints.push(
            `ALTER TABLE ${table} ADD CONSTRAINT ${constraintName(table, column.name, 'check')} CHECK (${column.name} IN (${column.enum_values.map(quoteValue).join(', ')}));`,
          );
        }
      }
      if (touched('is_unique')) {
        if (!added) constraints.push(...dropConstraint(table, names('key')));
        if (column.is_unique) {
          constraints.push(`ALTER TABLE ${table} ADD CONSTRAINT ${constraintName(table, column.name, 'key')} UNIQUE (${column.name});`);
        }
      }
      if (touched('is_indexed') || (columnChange.kind === 'renamed' && column.is_indexed)) {
        const index = indexName(table, column.name);
        if (!added) {
          for (const old of new Set([indexName(oldTable, oldColumn), indexName(table, oldColumn)])) {
            if (old !== index) indexes.push(`DROP INDEX IF EXISTS ${old};`);
          }
        }
        if (column.is_indexed) indexes.push(`CREATE INDEX IF NOT EXISTS ${index} ON ${table} (${column.name});`);
        else if (!added) indexes.push(`DROP INDEX IF EXISTS ${index};`);
      }
    }
  }

  // Dropped tables: children (tables referencing other dropped tables) first.
  const dropped = change.tables.filter((item) => item.kind === 'dropped');
  const droppedNames = new Set(dropped.map((item) => item.table.name));
  const ordered = [...dropped].sort((a, b) => {
    const aRefs = a.table.columns.some((column) => droppedNames.has(column.references_table) && column.references_table !== a.table.name);
    const bRefs = b.table.columns.some((column) => droppedNames.has(column.references_table) && column.references_table !== b.table.name);
    return Number(bRefs) - Number(aRefs);
  });
  for (const item of ordered) {
    dropTables.push(`DROP TABLE IF EXISTS ${item.table.name};`);
    summary.push(`- drop table ${item.table.name}`);
  }
  for (const item of change.tables.filter((tableChange) => tableChange.kind === 'added')) {
    summary.push(`- new table ${item.table.name} (created by its own migration)`);
  }

  const section = (title: string, lines: string[]) => (lines.length > 0 ? [`-- ${title}`, ...lines, ''] : []);
  const sql = [
    `-- Data model v${change.from_version} → v${change.to_version}, generated by Code Control.`,
    ...summary.map((line) => `-- ${line.slice(2)}`),
    '-- Renames run once (Postgres has no IF EXISTS for column renames); every other statement is safe to re-run.',
    '-- No SQL functions or triggers (ADR 010).',
    '',
    ...section('Table renames', renames),
    ...section('Column renames', columnRenames),
    ...section('New columns', adds),
    ...section('Column changes', alters),
    ...section('Constraints', constraints),
    ...section('Indexes', indexes),
    ...section('Drops (confirmed)', [...dropColumns, ...dropTables]),
  ].join('\n');
  return { path, sql: `${sql.trimEnd()}\n` };
};
