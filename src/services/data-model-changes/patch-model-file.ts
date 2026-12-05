import ts from 'typescript';
import type { RenderColumn } from '../codegen/types';
import { toPascalCase } from '../codegen/naming';
import type { ChangeIssue, ColumnChange, TableChange } from './types';

type Edit = { start: number; end: number; text: string };
type ChangedTable = Extract<TableChange, { kind: 'changed' }>;

const tsQuote = (value: string): string => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const unionOf = (values: string[]): string => values.map(tsQuote).join(' | ');

/** TS type of a column as the codegen model template writes it (enum columns use their alias). */
const fieldType = (entity: string, column: RenderColumn): string => {
  const base = column.enum_values.length > 0 ? `${entity}${toPascalCase(column.name)}` : column.ts_type.trim() || 'string';
  return column.not_null ? base : `${base} | null`;
};

const requiredOnCreate = (column: RenderColumn): boolean => column.not_null && !column.default_sql.trim();

const docText = (node: ts.Node): string =>
  ts
    .getJSDocCommentsAndTags(node)
    .filter(ts.isJSDoc)
    .map((doc) => (typeof doc.comment === 'string' ? doc.comment : ts.getTextOfJSDocComment(doc.comment) ?? ''))
    .join(' ');

const memberName = (member: ts.PropertySignature, file: ts.SourceFile): string =>
  member.name.getText(file).replace(/^['"]|['"]$/g, '');

const literalMembers = (alias: ts.TypeAliasDeclaration): ts.PropertySignature[] =>
  ts.isTypeLiteralNode(alias.type) ? alias.type.members.filter(ts.isPropertySignature) : [];

/** Index just after the newline that precedes the type literal's closing brace (insert new properties there). */
const closingBraceLineStart = (alias: ts.TypeAliasDeclaration, source: string): number => {
  const braceIndex = alias.type.getEnd() - 1;
  return source.lastIndexOf('\n', braceIndex - 1) + 1;
};

const propertyLine = (name: string, type: string, optional: boolean, description: string): string =>
  `${description ? `  /** ${description.replace(/\*\//g, '* /')} */\n` : ''}  ${name}${optional ? '?' : ''}: ${type};\n`;

/**
 * Applies a table change to a repo's model file (src/model/{entity}/index.ts) without re-rendering it,
 * so hand-written types stay: renames and drops reach every object type in the file; additions and
 * type changes go to the row type and Create/Update inputs; enum unions are rewritten; `Row in` and
 * `Allowed values for` docs follow a table rename. Returns issues instead of guessing when the row
 * type cannot be found. Pure.
 */
export const patchModelFile = (source: string, change: ChangedTable): { content: string; issues: ChangeIssue[] } => {
  const issues: ChangeIssue[] = [];
  const table = change.table.name;
  const oldTable = change.renamed_from ?? table;
  const entity = toPascalCase(change.table.entity);
  const file = ts.createSourceFile('model.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const aliases = file.statements.filter(ts.isTypeAliasDeclaration);
  const objectAliases = aliases.filter((alias) => ts.isTypeLiteralNode(alias.type));

  const row =
    objectAliases.find((alias) => new RegExp(`^Row in ${oldTable}\\b`).test(docText(alias).trim())) ??
    objectAliases.find((alias) => alias.name.text === entity);
  if (!row) {
    issues.push({ severity: 'error', table, column: '', message: `No row type ("Row in ${oldTable}." or type ${entity}) in src/model/${change.table.entity}/index.ts` });
    return { content: source, issues };
  }
  const create = objectAliases.find((alias) => alias.name.text === `Create${row.name.text}Input`);
  const update = objectAliases.find((alias) => alias.name.text === `Update${row.name.text}Input`);
  const edits: Edit[] = [];
  const touchedMembers = new Set<ts.Node>();
  const enumAliasInserts: string[] = [];
  const identifierRenames = new Map<string, string>();

  const typeAliasFor = (column: RenderColumn) => `${entity}${toPascalCase(column.name)}`;
  const findMember = (alias: ts.TypeAliasDeclaration | undefined, name: string) =>
    alias ? literalMembers(alias).find((member) => memberName(member, file) === name) : undefined;

  const setEnumValues = (columnChange: Extract<ColumnChange, { before: RenderColumn }>) => {
    const { column, before } = columnChange;
    const oldAliasName = `${entity}${toPascalCase(before.name)}`;
    const alias = aliases.find((item) => item.name.text === oldAliasName && !ts.isTypeLiteralNode(item.type));
    if (column.enum_values.length > 0 && alias) {
      edits.push({ start: alias.type.getStart(file), end: alias.type.getEnd(), text: unionOf(column.enum_values) });
    } else if (column.enum_values.length > 0) {
      enumAliasInserts.push(`/** Allowed values for ${table}.${column.name}. */\nexport type ${typeAliasFor(column)} = ${unionOf(column.enum_values)};\n\n`);
    }
  };

  for (const columnChange of change.columns) {
    const { column } = columnChange;
    if (columnChange.kind === 'dropped' || columnChange.kind === 'renamed') {
      const oldName = columnChange.kind === 'renamed' ? columnChange.from : column.name;
      for (const alias of objectAliases) {
        const member = findMember(alias, oldName);
        if (!member) continue;
        touchedMembers.add(member);
        if (columnChange.kind === 'dropped') {
          edits.push({ start: member.getFullStart(), end: member.getEnd(), text: '' });
          continue;
        }
        edits.push({ start: member.name.getStart(file), end: member.name.getEnd(), text: column.name });
        const isInput = alias === create || alias === update;
        if ((alias === row || isInput) && member.type && columnChange.changed.some((field) => field === 'type' || field === 'nullable' || field === 'enum_values')) {
          edits.push({ start: member.type.getStart(file), end: member.type.getEnd(), text: fieldType(entity, column) });
        }
      }
      if (columnChange.kind === 'renamed' && column.enum_values.length > 0) {
        identifierRenames.set(`${entity}${toPascalCase(columnChange.from)}`, typeAliasFor(column));
        if (columnChange.changed.includes('enum_values')) setEnumValues(columnChange);
      }
      if (columnChange.kind === 'dropped' && !findMember(row, oldName)) {
        issues.push({ severity: 'warning', table, column: oldName, message: `${oldName} is not in the row type; nothing to remove.` });
      }
      continue;
    }

    if (columnChange.kind === 'added') {
      if (findMember(row, column.name)) continue;
      if (column.enum_values.length > 0) {
        enumAliasInserts.push(`/** Allowed values for ${table}.${column.name}. */\nexport type ${typeAliasFor(column)} = ${unionOf(column.enum_values)};\n\n`);
      }
      const type = fieldType(entity, column);
      edits.push({ start: closingBraceLineStart(row, source), end: closingBraceLineStart(row, source), text: propertyLine(column.name, type, false, column.description) });
      if (create) {
        const at = closingBraceLineStart(create, source);
        edits.push({ start: at, end: at, text: propertyLine(column.name, type, !requiredOnCreate(column), '') });
      }
      if (update) {
        const at = closingBraceLineStart(update, source);
        edits.push({ start: at, end: at, text: propertyLine(column.name, type, true, '') });
      }
      continue;
    }

    // changed
    const typeChanged = columnChange.changed.some((field) => field === 'type' || field === 'nullable' || field === 'enum_values');
    if (columnChange.changed.includes('enum_values')) setEnumValues(columnChange);
    for (const alias of [row, create, update]) {
      const member = findMember(alias, column.name);
      if (!member?.type) continue;
      if (typeChanged) edits.push({ start: member.type.getStart(file), end: member.type.getEnd(), text: fieldType(entity, column) });
      if (alias === create && (columnChange.changed.includes('nullable') || columnChange.changed.includes('default_sql'))) {
        const optional = !requiredOnCreate(column);
        if (optional && !member.questionToken) edits.push({ start: member.name.getEnd(), end: member.name.getEnd(), text: '?' });
        if (!optional && member.questionToken) edits.push({ start: member.questionToken.getStart(file), end: member.questionToken.getEnd(), text: '' });
      }
    }
  }

  // Enum aliases renamed with their column: every reference in the file.
  if (identifierRenames.size > 0) {
    const visit = (node: ts.Node) => {
      if (ts.isIdentifier(node) && identifierRenames.has(node.text) && !touchedMembers.has(node.parent)) {
        edits.push({ start: node.getStart(file), end: node.getEnd(), text: identifierRenames.get(node.text)! });
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
  }
  if (enumAliasInserts.length > 0) {
    const at = row.getFullStart() === 0 ? 0 : source.lastIndexOf('\n', row.getStart(file) - 1) + 1;
    const docStart = ts.getJSDocCommentsAndTags(row)[0]?.getStart(file);
    const insertAt = docStart !== undefined ? source.lastIndexOf('\n', docStart - 1) + 1 : at;
    edits.push({ start: insertAt, end: insertAt, text: enumAliasInserts.join('') });
  }

  const unique = new Map<string, Edit>();
  for (const edit of edits) unique.set(`${edit.start}:${edit.end}:${edit.text}`, edit);
  let content = source;
  for (const edit of [...unique.values()].sort((a, b) => b.start - a.start || b.end - a.end)) {
    content = content.slice(0, edit.start) + edit.text + content.slice(edit.end);
  }
  if (oldTable !== table) {
    content = content
      .replace(new RegExp(`Row in ${oldTable}\\b`, 'g'), `Row in ${table}`)
      .replace(new RegExp(`Allowed values for ${oldTable}\\.`, 'g'), `Allowed values for ${table}.`);
  }
  return { content, issues };
};
