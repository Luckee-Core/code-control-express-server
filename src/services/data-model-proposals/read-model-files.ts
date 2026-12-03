import type { SoftwareSystemRepo } from '../../model/software-system-repo';
import { readRepoHead, type RepoHead } from '../data-model-deliveries/read-repo-render-state';
import { resolveRoleRepo } from '../data-model-deliveries/resolve-role-repos';
import { getFileText, listTreePaths } from '../github';
import { parseModelFile, type ParsedModel } from './parse-model-file';
import { ProposalRequestError } from './proposal-request-error';

const MODEL_PATH = /^src\/model\/([a-z0-9-]+)\/index\.ts$/;
const FETCH_BATCH = 8;

/** Model files are identical in storage, express and web; read the first of these that has any. */
const SOURCE_ROLES = ['storage', 'express', 'web'] as const;

export type ModelFilesSource = {
  repo: SoftwareSystemRepo;
  head: RepoHead;
  models: ParsedModel[];
};

/**
 * Reads src/model/{entity}/index.ts at the default-branch head of the software system's storage repo
 * (else express, else web) and parses their row types. Nothing is cloned or executed.
 */
export const readModelFiles = async (repos: SoftwareSystemRepo[]): Promise<ModelFilesSource & { heads: Map<string, RepoHead> }> => {
  const heads = new Map<string, RepoHead>();
  const tried: string[] = [];
  for (const role of SOURCE_ROLES) {
    const repo = resolveRoleRepo(repos, role);
    if (!repo || heads.has(repo.id)) continue;
    const head = await readRepoHead(repo);
    heads.set(repo.id, head);
    const paths = [...(await listTreePaths(head.ref, head.base_sha))].filter((path) => MODEL_PATH.test(path)).sort();
    tried.push(head.full_name);
    if (paths.length === 0) continue;

    const models: ParsedModel[] = [];
    for (let start = 0; start < paths.length; start += FETCH_BATCH) {
      const batch = paths.slice(start, start + FETCH_BATCH);
      const texts = await Promise.all(batch.map((path) => getFileText(head.ref, path, head.base_sha)));
      batch.forEach((path, index) => {
        const text = texts[index];
        const entity = path.match(MODEL_PATH)?.[1];
        if (text !== null && entity) models.push(...parseModelFile(entity, text));
      });
    }
    if (models.length > 0) return { repo, head, models, heads };
  }
  if (tried.length === 0) {
    throw new ProposalRequestError(400, 'This software system has no storage, express or web repo linked to import from.');
  }
  throw new ProposalRequestError(
    400,
    `No model files found (src/model/{entity}/index.ts with a "Row in {table}." row type) in ${tried.join(', ')}.`,
  );
};
