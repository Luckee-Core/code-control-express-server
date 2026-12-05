import type { RepoHead } from '../data-model-deliveries/read-repo-render-state';
import { getFileText, listTreePaths } from '../github';
import { FETCH_BATCH, MAX_REPO_BYTES, MAX_REPO_FILES, SKIP_PATH, SOURCE_PATH } from './config';
import type { RepoSource } from './types';

/**
 * Reads the text of a repo's source files (index.ts, src/**\/*.ts(x), migrations/*.sql) at its
 * default-branch head, up to MAX_REPO_FILES / MAX_REPO_BYTES. Paths past the caps are listed in
 * `omitted` so the review can say what was not scanned.
 */
export const readRepoSource = async (head: RepoHead, extraPaths: string[] = []): Promise<RepoSource> => {
  const tree = await listTreePaths(head.ref, head.base_sha);
  const wanted = new Set(extraPaths.filter((path) => tree.has(path)));
  const paths = [...tree].filter((path) => SOURCE_PATH.test(path) && !SKIP_PATH.test(path)).sort();
  const ordered = [...wanted, ...paths.filter((path) => !wanted.has(path))];

  const files = new Map<string, string>();
  const omitted: string[] = [];
  let bytes = 0;
  for (let start = 0; start < ordered.length; start += FETCH_BATCH) {
    if (files.size >= MAX_REPO_FILES || bytes >= MAX_REPO_BYTES) {
      omitted.push(...ordered.slice(start));
      break;
    }
    const batch = ordered.slice(start, start + FETCH_BATCH);
    const texts = await Promise.all(batch.map((path) => getFileText(head.ref, path, head.base_sha)));
    batch.forEach((path, index) => {
      const text = texts[index];
      if (text === null) return;
      if (files.size >= MAX_REPO_FILES || bytes + text.length > MAX_REPO_BYTES) {
        omitted.push(path);
        return;
      }
      files.set(path, text);
      bytes += text.length;
    });
  }
  return { files, omitted };
};
