import { hasLiteral, hasWord, usesField } from './field-uses';
import type { ImpactFile, ImpactIdentifiers, ImpactMatch, RepoSource } from './types';

const IMPORT_FROM = /(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

/** Repo path an import specifier points at (relative or @/ → src/), without extension; null for packages. */
const resolveImport = (fromPath: string, specifier: string): string | null => {
  let target: string;
  if (specifier.startsWith('@/')) target = `src/${specifier.slice(2)}`;
  else if (specifier.startsWith('.')) {
    const parts = fromPath.split('/').slice(0, -1);
    for (const piece of specifier.split('/')) {
      if (piece === '..') parts.pop();
      else if (piece !== '.') parts.push(piece);
    }
    target = parts.join('/');
  } else return null;
  return target.replace(/\.(ts|tsx|js|jsx)$/, '').replace(/\/index$/, '');
};

const moduleKey = (path: string): string => path.replace(/\.(ts|tsx|sql)$/, '').replace(/\/index$/, '');

/** Files Code Control writes itself or never edits: migrations and the shared model files. */
const isExcluded = (path: string, excluded: Set<string>): boolean => path.startsWith('migrations/') || excluded.has(path);

/**
 * Finds the files a change touches. Entity files import the entity's model or name its types,
 * table or data operations; related files import an entity file (one hop, e.g. a row component
 * whose props are typed in its parent). In both, every line that uses a renamed/dropped/changed
 * column or a removed enum value is recorded. `excluded` lists files Code Control writes (model
 * files). Pure.
 */
export const scanChangeImpact = (source: RepoSource, identifiers: ImpactIdentifiers, excluded: Set<string> = new Set()): ImpactFile[] => {
  const entityPaths = new Set<string>();
  for (const [path, text] of source.files) {
    if (isExcluded(path, excluded)) continue;
    const touches = identifiers.tables.some(
      (table) =>
        text.includes(`model/${table.entity}'`) ||
        text.includes(`model/${table.entity}"`) ||
        hasWord(text, table.table) ||
        table.type_names.some((name) => hasWord(text, name)) ||
        table.operations.some((name) => hasWord(text, name)),
    );
    if (touches) entityPaths.add(path);
  }

  const entityModules = new Set([...entityPaths].map(moduleKey));
  const relatedPaths = new Set<string>();
  for (const [path, text] of source.files) {
    if (entityPaths.has(path) || isExcluded(path, excluded)) continue;
    for (const match of text.matchAll(IMPORT_FROM)) {
      const target = resolveImport(path, match[1] ?? match[2]);
      if (target && entityModules.has(target)) {
        relatedPaths.add(path);
        break;
      }
    }
  }

  const fields = identifiers.tables.flatMap((table) => [...table.gone_fields, ...table.changed_fields]);
  const values = identifiers.tables.flatMap((table) => table.removed_enum_values);
  const words = identifiers.tables.flatMap((table) => table.edit_words);

  const result: ImpactFile[] = [];
  for (const [paths, reason] of [[entityPaths, 'entity'], [relatedPaths, 'related']] as const) {
    for (const path of [...paths].sort()) {
      const lines = source.files.get(path)!.split('\n');
      const matches: ImpactMatch[] = [];
      lines.forEach((text, index) => {
        const found = [
          ...fields.filter((field) => usesField(text, field)),
          ...values.filter((value) => hasLiteral(text, value)),
          ...words.filter((word) => hasWord(text, word)),
        ];
        if (found.length > 0) matches.push({ line: index + 1, text: text.trim().slice(0, 200), identifiers: [...new Set(found)] });
      });
      if (reason === 'entity' || matches.length > 0) result.push({ path, reason, matches });
    }
  }
  return result;
};
