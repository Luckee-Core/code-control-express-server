import type { MigrationSource } from '../../model/schema-introspection';
import type { RepoHead } from '../data-model-deliveries/read-repo-render-state';
import { getFileText, listTreePaths } from '../github';
import { ProposalRequestError } from './proposal-request-error';

const MIGRATION_PATH = /^migrations\/[^/]+\.sql$/;
const MODEL_PATH = /^src\/model\/([a-z0-9-]+)\/index\.ts$/;
/** Generated model files start the row type's doc comment with "Row in {table}." */
const ROW_IN_TABLE = /Row in ([a-z0-9_]+)\b/;
const FETCH_BATCH = 8;

export type StorageSchemaSources = {
  migrations: MigrationSource[];
  /** table name → entity folder of an existing src/model/{entity}/index.ts that documents it. */
  entityByTable: Record<string, string>;
};

const fetchTexts = async (head: RepoHead, paths: string[]): Promise<Array<string | null>> => {
  const texts: Array<string | null> = [];
  for (let start = 0; start < paths.length; start += FETCH_BATCH) {
    const batch = paths.slice(start, start + FETCH_BATCH);
    texts.push(...(await Promise.all(batch.map((path) => getFileText(head.ref, path, head.base_sha)))));
  }
  return texts;
};

/**
 * Reads every migrations/*.sql file (file-name order) at the repo's default-branch head, plus the
 * entity folder names of existing model files, so imported tables keep the repo's entity names.
 */
export const readStorageSchemaSources = async (head: RepoHead): Promise<StorageSchemaSources> => {
  const tree = [...(await listTreePaths(head.ref, head.base_sha))];
  const migrationPaths = tree.filter((path) => MIGRATION_PATH.test(path)).sort();
  if (migrationPaths.length === 0) {
    throw new ProposalRequestError(400, `${head.full_name} has no migrations/*.sql files on ${head.base_branch}`);
  }
  const modelPaths = tree.filter((path) => MODEL_PATH.test(path));

  const [migrationTexts, modelTexts] = await Promise.all([fetchTexts(head, migrationPaths), fetchTexts(head, modelPaths)]);

  const migrations: MigrationSource[] = [];
  migrationPaths.forEach((path, index) => {
    const sql = migrationTexts[index];
    if (sql !== null) migrations.push({ name: path.slice('migrations/'.length), sql });
  });

  const entityByTable: Record<string, string> = {};
  modelPaths.forEach((path, index) => {
    const table = modelTexts[index]?.match(ROW_IN_TABLE)?.[1];
    const entity = path.match(MODEL_PATH)?.[1];
    if (table && entity && !entityByTable[table]) entityByTable[table] = entity;
  });

  return { migrations, entityByTable };
};
