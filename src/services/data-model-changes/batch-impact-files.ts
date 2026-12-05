import { MAX_BATCH_CHARS } from './config';
import type { ImpactFile, RepoSource } from './types';

/** Layer order: data access first, then services, routes/api, store, pages (later batches see earlier summaries). */
const LAYERS: RegExp[] = [
  /^src\/data\//,
  /^src\/services\/storage\//,
  /^src\/services\//,
  /^src\/(api|app\/api)\//,
  /^src\/store\//,
  /^src\/(utils|components)\//,
  /^src\/(packages|app)\//,
];

const layerOf = (path: string): number => {
  const index = LAYERS.findIndex((pattern) => pattern.test(path));
  return index === -1 ? LAYERS.length : index;
};

/**
 * Splits the files to edit (those with matches, plus entity files without matches while the first
 * batch has room) into AI-sized batches by layer. Pure.
 */
export const batchImpactFiles = (impact: ImpactFile[], source: RepoSource): string[][] => {
  const toEdit = impact
    .filter((file) => file.matches.length > 0)
    .sort((a, b) => layerOf(a.path) - layerOf(b.path) || a.path.localeCompare(b.path));
  const batches: string[][] = [];
  let current: string[] = [];
  let size = 0;
  for (const file of toEdit) {
    const length = source.files.get(file.path)?.length ?? 0;
    if (current.length > 0 && size + length > MAX_BATCH_CHARS) {
      batches.push(current);
      current = [];
      size = 0;
    }
    current.push(file.path);
    size += length;
  }
  if (current.length > 0) batches.push(current);
  return batches;
};
