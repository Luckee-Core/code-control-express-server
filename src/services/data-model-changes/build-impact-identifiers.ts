import { toPascalCase } from '../codegen/naming';
import type { ProposedTable } from '../../model/data-model-proposal';
import type { ImpactIdentifiers, RepoSource, TableChange } from './types';

const EXPORTED_CONST = /export\s+const\s+([A-Za-z_$][\w$]*)/g;

/** Exported function names of storage data files whose SQL names the table (hand-written operations included). */
const storageOperations = (storage: RepoSource | null, table: string): string[] => {
  if (!storage) return [];
  const pattern = new RegExp(`\\b${table}\\b`);
  const names = new Set<string>();
  for (const [path, text] of storage.files) {
    if (!path.startsWith('src/data/') || !pattern.test(text)) continue;
    for (const match of text.matchAll(EXPORTED_CONST)) names.add(match[1]);
  }
  return [...names];
};

/**
 * Names the scans look for, per changed or dropped table: old and new table names, the entity's type
 * names, its data operations (read from the storage repo, so hand-written ones count), the columns
 * that disappear (renamed or dropped), columns whose type/nullability/values change, and removed
 * enum values. Tables whose change is database-only are left out. Pure.
 */
export const buildImpactIdentifiers = (
  changes: TableChange[],
  targetTables: ProposedTable[],
  storage: RepoSource | null,
): ImpactIdentifiers => ({
  tables: changes
    .filter((change) => change.kind !== 'added')
    .map((change) => {
      const before = change.kind === 'changed' ? change.before : change.table;
      const entity = toPascalCase(before.entity);
      const columnChanges = change.kind === 'changed' ? change.columns : [];
      const gone = columnChanges.flatMap((column) =>
        column.kind === 'dropped' ? [column.column.name] : column.kind === 'renamed' ? [column.from] : [],
      );
      const changed = columnChanges.flatMap((column) =>
        column.kind === 'changed' && column.changed.some((field) => field === 'type' || field === 'nullable' || field === 'enum_values')
          ? [column.column.name]
          : [],
      );
      const removedValues = columnChanges.flatMap((column) =>
        column.kind === 'changed' || column.kind === 'renamed'
          ? column.before.enum_values.filter((value) => !column.column.enum_values.includes(value))
          : [],
      );
      const enumAliases = columnChanges.flatMap((column) =>
        (column.kind === 'renamed' || column.kind === 'dropped') && (column.kind === 'renamed' ? column.before : column.column).enum_values.length > 0
          ? [`${entity}${toPascalCase(column.kind === 'renamed' ? column.from : column.column.name)}`]
          : [],
      );
      const renamedOrDropped = change.kind === 'dropped' || (change.kind === 'changed' && Boolean(change.renamed_from));
      const operations = storageOperations(storage, before.name);
      const typeNames = [entity, `Create${entity}Input`, `Update${entity}Input`, ...enumAliases];
      const fieldOwners: Record<string, string[]> = {};
      for (const field of gone) {
        const owners = targetTables.filter((table) => table.name !== change.table.name && table.columns.some((column) => column.name === field));
        if (owners.length === 0) continue;
        fieldOwners[field] = owners.flatMap((table) => {
          const owner = toPascalCase(table.entity);
          return [table.name, owner, `Create${owner}Input`, `Update${owner}Input`, ...storageOperations(storage, table.name)];
        });
      }
      return {
        table: before.name,
        new_table: change.kind === 'dropped' ? '' : change.table.name,
        entity: before.entity,
        type_names: typeNames,
        operations,
        gone_fields: gone,
        changed_fields: changed,
        removed_enum_values: removedValues,
        edit_words: [
          ...(renamedOrDropped ? [before.name] : []),
          ...(change.kind === 'dropped' ? [...typeNames, ...operations] : []),
        ],
        field_owners: fieldOwners,
      };
    })
    // Database-only changes (delete rules, defaults, indexes) need no code edits.
    .filter((table) => table.edit_words.length + table.gone_fields.length + table.changed_fields.length + table.removed_enum_values.length > 0),
});
