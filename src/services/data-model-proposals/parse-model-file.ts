import ts from 'typescript';

/** One field of a row type in src/model/{entity}/index.ts. */
export type ParsedModelField = {
  name: string;
  /** TS type without `| null`, e.g. string, number, PostQueueItemStatus, Record<string, unknown>. */
  ts_type: string;
  nullable: boolean;
  /** String literal values when the type is a literal union (inline or via an alias in the file). */
  enum_values: string[];
  /** Optional (or absent) in Create{Entity}Input: the column has a default or is nullable. */
  optional_on_create: boolean;
  description: string;
};

/** A row type documented as `Row in {table}. {purpose}`. */
export type ParsedModel = {
  /** Folder name: src/model/{entity}/index.ts. */
  entity: string;
  type_name: string;
  table: string;
  purpose: string;
  fields: ParsedModelField[];
};

const ROW_IN_TABLE = /^Row in ([a-z0-9_]+)\.?\s*([\s\S]*)$/;

const docText = (node: ts.Node): string =>
  ts
    .getJSDocCommentsAndTags(node)
    .filter(ts.isJSDoc)
    .map((doc) => (typeof doc.comment === 'string' ? doc.comment : ts.getTextOfJSDocComment(doc.comment) ?? ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

/** String literal values of `'a' | 'b'`; null when any member is not a string literal. */
const literalValues = (node: ts.TypeNode): string[] | null => {
  const members = ts.isUnionTypeNode(node) ? node.types : [node];
  const values: string[] = [];
  for (const member of members) {
    if (!ts.isLiteralTypeNode(member) || !ts.isStringLiteral(member.literal)) return null;
    values.push(member.literal.text);
  }
  return values;
};

const isNullType = (node: ts.TypeNode): boolean =>
  ts.isLiteralTypeNode(node) && node.literal.kind === ts.SyntaxKind.NullKeyword;

/**
 * Reads the row types of one generated (or codegen-shaped) model file: the type alias whose doc starts
 * `Row in {table}.`, its fields with docs and nullability, enum values from literal unions, and which
 * fields Create{Type}Input leaves optional. Types only; nothing is executed.
 */
export const parseModelFile = (entity: string, source: string): ParsedModel[] => {
  const file = ts.createSourceFile(`${entity}.ts`, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const aliases = file.statements.filter(ts.isTypeAliasDeclaration);
  const literalAliases = new Map<string, string[]>();
  for (const alias of aliases) {
    const values = literalValues(alias.type);
    if (values) literalAliases.set(alias.name.text, values);
  }

  const membersOf = (alias: ts.TypeAliasDeclaration | undefined): ts.PropertySignature[] =>
    alias && ts.isTypeLiteralNode(alias.type) ? alias.type.members.filter(ts.isPropertySignature) : [];

  const models: ParsedModel[] = [];
  for (const alias of aliases) {
    const match = docText(alias).match(ROW_IN_TABLE);
    if (!match || !ts.isTypeLiteralNode(alias.type)) continue;
    const createInput = aliases.find((candidate) => candidate.name.text === `Create${alias.name.text}Input`);
    const createMembers = new Map(
      membersOf(createInput).map((member) => [member.name.getText(file), member] as const),
    );

    const fields = membersOf(alias).flatMap((member): ParsedModelField[] => {
      if (!member.type) return [];
      const name = member.name.getText(file).replace(/^['"]|['"]$/g, '');
      const parts = ts.isUnionTypeNode(member.type) ? [...member.type.types] : [member.type];
      const nonNull = parts.filter((part) => !isNullType(part));
      const nullable = nonNull.length !== parts.length;
      const tsType = nonNull.map((part) => part.getText(file)).join(' | ');
      const inline = nonNull.length > 0 ? literalValues(ts.factory.createUnionTypeNode(nonNull)) : null;
      const enumValues = inline ?? literalAliases.get(tsType) ?? [];
      const onCreate = createMembers.get(name);
      return [
        {
          name,
          ts_type: tsType,
          nullable,
          enum_values: enumValues,
          optional_on_create: !createInput || !onCreate || Boolean(onCreate.questionToken),
          description: docText(member),
        },
      ];
    });

    models.push({ entity, type_name: alias.name.text, table: match[1], purpose: match[2].trim(), fields });
  }
  return models;
};
