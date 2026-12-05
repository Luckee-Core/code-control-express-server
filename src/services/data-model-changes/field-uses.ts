const escape = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const SQL_LINE = /\b(SELECT|INSERT|UPDATE|DELETE|WHERE|SET|RETURNING|ORDER\s+BY|GROUP\s+BY|VALUES|ON\s+CONFLICT|FROM|JOIN|INTO)\b/i;

/**
 * True when the line uses `field` as a property or column: `.field`, `field:` / `field?:`,
 * `'field'` / `"field"` / `` `field` ``, `{ field }` / `{ a, field }` destructuring, `field,` in an
 * object/array, or the bare word on a line that looks like SQL. Import lines never count.
 */
export const usesField = (line: string, field: string): boolean => {
  if (/^\s*import\s/.test(line)) return false;
  const name = escape(field);
  const patterns = [
    new RegExp(`\\.${name}(?![\\w$])`),
    new RegExp(`(?<![\\w$.])${name}\\??\\s*:`),
    new RegExp(`['"\`]${name}['"\`]`),
    new RegExp(`\\{[^}]*(?<![\\w$])${name}(?![\\w$])[^}]*\\}`),
    new RegExp(`(?<![\\w$.])${name}\\s*,`),
  ];
  if (patterns.some((pattern) => pattern.test(line))) return true;
  return SQL_LINE.test(line) && new RegExp(`(?<![\\w$])${name}(?![\\w$])`).test(line);
};

/** True when the line has the word (identifier boundaries, so post_queue does not match post_queue_items). */
export const hasWord = (line: string, word: string): boolean => new RegExp(`(?<![\\w$])${escape(word)}(?![\\w$])`).test(line);

/** True when the line has the string literal 'value' / "value" / `value`. */
export const hasLiteral = (line: string, value: string): boolean => new RegExp(`['"\`]${escape(value)}['"\`]`).test(line);
