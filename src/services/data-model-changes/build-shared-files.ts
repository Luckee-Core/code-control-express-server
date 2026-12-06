import type { ProposedTable } from '../../model/data-model-proposal';
import type { CanonicalDataClient } from '../canonical-data-client';
import type { CodegenRole, CodegenVocabulary } from '../codegen';
import type { RepoHead } from '../data-model-deliveries/read-repo-render-state';
import { buildRouteExposure } from '../data-model-deliveries/build-route-exposure';
import { migrationPath, nextMigrationNumber } from './next-migration-number';
import { patchModelFile } from './patch-model-file';
import { renderChangeMigration } from './render-change-migration';
import { renderNewTableFiles } from './render-new-table-files';
import type { ChangeIssue, DataModelChangeSet, RepoSource, SharedFile, SharedFiles } from './types';

const modelPath = (entity: string): string => `src/model/${entity}/index.ts`;

/** The change migration's path: after the codegen CREATE TABLE migrations of any new tables. */
export const changeMigrationPath = (change: DataModelChangeSet, storagePaths: Iterable<string>): string => {
  const added = change.tables.filter((table) => table.kind === 'added').length;
  return migrationPath(nextMigrationNumber(storagePaths) + added, `data_model_v${change.to_version}`);
};

/**
 * Files Code Control writes itself for one repo (the agent must not edit them): storage's change
 * migration; every changed table's model file, patched from the storage repo's copy so the bytes are
 * identical in storage, express and web; model files and barrel lines of dropped tables removed; and
 * codegen files for new tables.
 */
export const buildSharedFiles = async (input: {
  client: CanonicalDataClient;
  role: CodegenRole;
  change: DataModelChangeSet;
  targetTables: ProposedTable[];
  vocabulary: CodegenVocabulary;
  storageSource: RepoSource;
  roleSource: RepoSource;
  roleHead: RepoHead;
  /** The repo's CRUD is hand-written (imported): new tables get their CRUD in this change (ADR 016). */
  handWrittenCrud?: boolean;
  /** Needed for the gateway route migration of hand-written repos (storage only). */
  softwareSystemId?: string;
}): Promise<SharedFiles> => {
  const { change, role } = input;
  const files: SharedFile[] = [];
  const issues: ChangeIssue[] = [];

  for (const table of change.tables) {
    if (table.kind === 'changed') {
      const path = modelPath(table.table.entity);
      const storageText = input.storageSource.files.get(path);
      if (storageText === undefined) {
        issues.push({ severity: 'error', table: table.table.name, column: '', message: `Storage repo has no ${path} to patch.` });
        continue;
      }
      const patched = patchModelFile(storageText, table);
      issues.push(...patched.issues);
      // Database-only change (delete rule, default, index): the types stay as they are.
      if (patched.content === storageText) continue;
      const current = input.roleSource.files.get(path);
      if (current === undefined) {
        // This repo keeps its types elsewhere: the impact scan hands those files to the agent.
        if (role !== 'storage') issues.push({ severity: 'warning', table: table.table.name, column: '', message: `This repo has no ${path}; the agent updates its own types instead.` });
        continue;
      }
      if (role !== 'storage' && current !== storageText) {
        issues.push({ severity: 'warning', table: table.table.name, column: '', message: `${path} differed from the storage repo's copy; it is replaced with storage's (patched) version so all repos match.` });
      }
      files.push({ path, content: patched.content, reason: 'model file (patched from storage)' });
    }
    if (table.kind === 'dropped') {
      const path = modelPath(table.table.entity);
      if (input.roleSource.files.has(path)) files.push({ path, content: null, reason: 'model file of a dropped table' });
    }
  }

  const dropped = change.tables.filter((table) => table.kind === 'dropped').map((table) => table.table.entity);
  const barrel = input.roleSource.files.get('src/model/index.ts');
  if (barrel && dropped.length > 0) {
    const kept = barrel
      .split('\n')
      .filter((line) => !dropped.some((entity) => line.includes(`'./${entity}'`) || line.includes(`"./${entity}"`)))
      .join('\n');
    if (kept !== barrel) files.push({ path: 'src/model/index.ts', content: kept, reason: 'model barrel (dropped tables)' });
  }

  const added = change.tables.flatMap((table) => (table.kind === 'added' ? [table.table] : []));
  const rendered = await renderNewTableFiles({
    client: input.client,
    role,
    tables: added,
    allTables: input.targetTables,
    vocabulary: input.vocabulary,
    version: change.to_version,
    head: input.roleHead,
    handWrittenCrud: input.handWrittenCrud,
  });
  files.push(...rendered.files.filter((file) => !files.some((existing) => existing.path === file.path)));
  issues.push(...rendered.issues);

  let migration: string | null = null;
  if (role === 'storage') {
    migration = changeMigrationPath(change, input.storageSource.files.keys());
    const rendered = renderChangeMigration(change, migration);
    if (rendered.sql.split('\n').some((line) => line.trim() && !line.startsWith('--'))) {
      files.push({ path: migration, content: rendered.sql, reason: 'change migration' });
    } else {
      migration = null;
    }
  }
  // Hand-written repos never get an API tab update, so storage's change PR also exposes the new tables'
  // routes on the gateway and disables those of dropped tables (ADR 016).
  if (role === 'storage' && input.handWrittenCrud && input.softwareSystemId) {
    const exposure = await buildRouteExposure(input.client, {
      softwareSystemId: input.softwareSystemId,
      version: change.to_version,
      added,
      removed: change.tables.flatMap((table) => (table.kind === 'dropped' ? [table.table] : [])),
      existingPaths: [...input.storageSource.files.keys(), ...files.map((file) => file.path)],
    });
    if (exposure) files.push({ path: exposure.path, content: exposure.sql, reason: 'gateway routes (new and dropped tables)' });
  }
  return { files, migration_path: migration, issues };
};
