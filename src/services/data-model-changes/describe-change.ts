import type { ColumnChange, ColumnChangeField, DataModelChangeSet } from './types';

const FIELD_LABEL: Record<ColumnChangeField, string> = {
  type: 'type',
  nullable: 'nullable',
  default_sql: 'default',
  enum_values: 'allowed values',
  references_table: 'references',
  on_delete: 'on delete',
  is_unique: 'unique',
  is_indexed: 'index',
};

const fieldValue = (column: Extract<ColumnChange, { before: unknown }>['column'], field: ColumnChangeField): string => {
  switch (field) {
    case 'type':
      return column.sql_type;
    case 'nullable':
      return column.not_null ? 'NOT NULL' : 'nullable';
    case 'default_sql':
      return column.default_sql || 'none';
    case 'enum_values':
      return column.enum_values.join(' | ') || 'any';
    case 'references_table':
      return column.references_table || 'none';
    case 'on_delete':
      return column.on_delete;
    case 'is_unique':
      return column.is_unique ? 'yes' : 'no';
    case 'is_indexed':
      return column.is_indexed ? 'yes' : 'no';
  }
};

/** One markdown bullet per table change (with nested column lines), for prompts and PR bodies. Pure. */
export const describeChange = (change: DataModelChangeSet): string[] => {
  const lines: string[] = [];
  for (const table of change.tables) {
    if (table.kind === 'added') {
      lines.push(`- **new table** \`${table.table.name}\` (${table.columns.map((column) => column.name).join(', ')})`);
      continue;
    }
    if (table.kind === 'dropped') {
      lines.push(`- **drop table** \`${table.table.name}\``);
      continue;
    }
    lines.push(
      table.renamed_from
        ? `- **rename table** \`${table.renamed_from}\` → \`${table.table.name}\``
        : `- table \`${table.table.name}\`${table.lifecycle_changed ? ` (lifecycle ${table.before.lifecycle} → ${table.table.lifecycle})` : ''}`,
    );
    for (const column of table.columns) {
      if (column.kind === 'added') lines.push(`  - add column \`${column.column.name}\` ${column.column.sql_type}${column.column.not_null ? ' NOT NULL' : ''}`);
      else if (column.kind === 'dropped') lines.push(`  - **drop column** \`${column.column.name}\``);
      else {
        const changes = column.changed.map((field) => `${FIELD_LABEL[field]}: ${fieldValue(column.before, field)} → ${fieldValue(column.column, field)}`);
        lines.push(
          column.kind === 'renamed'
            ? `  - **rename column** \`${column.from}\` → \`${column.column.name}\`${changes.length > 0 ? ` (${changes.join('; ')})` : ''}`
            : `  - \`${column.column.name}\`: ${changes.join('; ')}`,
        );
      }
    }
  }
  return lines;
};
