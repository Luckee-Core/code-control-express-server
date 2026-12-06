import { updateAgentRun } from '../../data/agent-runs';
import { getDataModelDeliveryById, listDataModelDeliveriesBySoftwareSystemRepoId } from '../../data/data-model-deliveries';
import { replacePrAgentEdits } from '../../data/pr-agent-edits';
import type { AgentRun, AgentRunFinding } from '../../model/agent-run';
import { checkEditedFiles } from '../agent-runs/check-edited-files';
import { keepTrailingNewline } from '../agent-runs/file-text';
import { findDanglingImports } from '../agent-runs/find-dangling-imports';
import { loadFileChecks } from '../agent-runs/load-file-checks';
import { loadRoleConventionsText } from '../agent-runs/load-role-conventions';
import type { CanonicalDataClient } from '../canonical-data-client';
import type { CodegenRole } from '../codegen';
import { hasHandWrittenCrud } from '../data-model-deliveries/has-hand-written-crud';
import { readRepoHead } from '../data-model-deliveries/read-repo-render-state';
import { resolveRoleRepo } from '../data-model-deliveries/resolve-role-repos';
import { loadPreviousVersions } from '../pr-agent/run-pr-agent';
import { batchImpactFiles } from './batch-impact-files';
import { buildImpactIdentifiers } from './build-impact-identifiers';
import {
  buildModelChangeSystemPrompt,
  buildModelChangeUserMessage,
  MODEL_CHANGE_SCHEMA,
  type ModelChangeAnswer,
} from './build-model-change-prompt';
import { buildSharedFiles } from './build-shared-files';
import { callChangeEditAi } from './call-change-edit-ai';
import { callChangeFixAi } from './call-change-fix-ai';
import { MAX_FIX_PASSES } from './config';
import { findLeftoverReferences } from './find-leftover-references';
import { loadChangeContext } from './load-change-context';
import { readRepoSource } from './read-repo-source';
import { scanChangeImpact } from './scan-change-impact';
import type { RepoSource } from './types';

const safePath = (path: string): boolean => Boolean(path.trim()) && !path.startsWith('/') && !path.includes('..');
const scopeWarning = (path: string, message: string): AgentRunFinding => ({ severity: 'warning', path, message, convention_key: 'agent.scope' });

type AiEdit = { path: string; content: string | null; explanation: string };

/**
 * Executes a model_change run for one repo: computes the change (target vs the delivery's baseline),
 * writes the shared files (migration, patched models, new-table codegen), scans the repo for uses of
 * what changes, has Claude edit them batch by batch, re-scans for leftovers (one fix pass), and stores
 * every change for review (needs_review). Nothing is committed here.
 */
export const runModelChangeAgent = async (client: CanonicalDataClient, run: AgentRun): Promise<void> => {
  if (!run.delivery_id) throw new Error('Model change run has no delivery');
  const delivery = await getDataModelDeliveryById(client, run.delivery_id);
  if (!delivery) throw new Error('Model change delivery not found');
  const role = delivery.role as CodegenRole;
  const feedback = String(run.input.feedback ?? '').trim();

  const context = await loadChangeContext(client, delivery.proposal_id, { fromProposalId: delivery.from_proposal_id, anyStatus: true });
  const { change } = context;
  if (!change) throw new Error('No delivered baseline to compute the change from');
  const roleRepo = context.repos.find((repo) => repo.id === delivery.software_system_repo_id);
  const storageRepo = resolveRoleRepo(context.repos, 'storage');
  if (!roleRepo) throw new Error('The repo of this delivery is no longer linked');
  if (!storageRepo) throw new Error('No storage repo is linked; its model files are the source for every repo');

  const roleHead = await readRepoHead(roleRepo);
  const storageHead = role === 'storage' ? roleHead : await readRepoHead(storageRepo);
  const roleSource = await readRepoSource(roleHead);
  const storageSource: RepoSource =
    role === 'storage'
      ? roleSource
      : await readRepoSource(storageHead).then((source) => ({
          files: new Map([...source.files].filter(([path]) => path.startsWith('src/model/') || path.startsWith('src/data/') || path.startsWith('migrations/'))),
          omitted: source.omitted,
        }));

  const shared = await buildSharedFiles({
    client,
    role,
    change,
    targetTables: context.targetVersion.tables,
    vocabulary: context.inputs.vocabulary,
    storageSource,
    roleSource,
    roleHead,
    handWrittenCrud: hasHandWrittenCrud(await listDataModelDeliveriesBySoftwareSystemRepoId(client, roleRepo.id)),
    softwareSystemId: delivery.software_system_id,
  });
  const sharedPaths = new Set(shared.files.map((file) => file.path));
  const identifiers = buildImpactIdentifiers(change.tables, context.targetVersion.tables, storageSource);
  const impact = scanChangeImpact(roleSource, identifiers, sharedPaths);
  const batches = batchImpactFiles(impact, roleSource);
  const impactPaths = new Set(impact.map((file) => file.path));

  const [conventionsText, previous, checks] = await Promise.all([
    loadRoleConventionsText(client, role),
    loadPreviousVersions(client, run),
    loadFileChecks(client),
  ]);
  const systemPrompt = buildModelChangeSystemPrompt(conventionsText);
  const findings: AgentRunFinding[] = shared.issues.map((issue) => ({
    severity: issue.severity,
    path: issue.table ? `${issue.table}${issue.column ? `.${issue.column}` : ''}` : '',
    message: issue.message,
    convention_key: 'model_change.shared',
  }));
  if (roleSource.omitted.length > 0) {
    findings.push({ severity: 'warning', path: '', message: `${roleSource.omitted.length} files were over the size limit and not scanned.`, convention_key: 'model_change.scan' });
  }

  // AI edits keyed by path (later batches / the fix pass replace earlier content).
  const aiEdits = new Map<string, AiEdit>();
  const summaries: string[] = [];
  const notes: string[] = [];
  const editable = (path: string) => roleSource.files.has(path) && !sharedPaths.has(path) && !path.endsWith('.md');
  const currentText = (path: string): string | null => {
    const edit = aiEdits.get(path);
    if (edit) return edit.content;
    return roleSource.files.get(path) ?? null;
  };
  const takeAnswer = (answer: ModelChangeAnswer, allowed: Set<string>) => {
    if (answer.summary) summaries.push(answer.summary);
    notes.push(...(answer.notes ?? []));
    for (const edit of answer.edits ?? []) {
      if (!safePath(edit.path) || !allowed.has(edit.path) || !editable(edit.path)) {
        findings.push(scopeWarning(edit.path, sharedPaths.has(edit.path) ? 'Edit dropped: Code Control writes this file' : 'Edit dropped: not one of the files given to the agent'));
        continue;
      }
      const content = keepTrailingNewline(roleSource.files.get(edit.path), edit.content);
      aiEdits.set(edit.path, { path: edit.path, content, explanation: edit.explanation });
    }
    for (const item of answer.deletes ?? []) {
      if (!safePath(item.path) || !allowed.has(item.path) || !editable(item.path)) {
        findings.push(scopeWarning(item.path, 'Delete dropped: not one of the files given to the agent'));
        continue;
      }
      aiEdits.set(item.path, { path: item.path, content: null, explanation: item.explanation });
    }
  };

  for (const [index, paths] of batches.entries()) {
    const answer = await callChangeEditAi<ModelChangeAnswer>(client, {
      runId: run.id,
      batchIndex: index,
      systemPrompt,
      userMessage: buildModelChangeUserMessage({
        run,
        repoFullName: roleHead.full_name,
        role,
        change,
        shared: shared.files,
        impact,
        batch: paths.map((path) => ({ path, content: roleSource.files.get(path) ?? '' })),
        batchIndex: index,
        batchCount: batches.length,
        earlierSummaries: [...summaries],
        feedback,
        previous,
        leftovers: [],
      }),
      schema: MODEL_CHANGE_SCHEMA,
    });
    takeAnswer(answer, new Set(paths));
  }

  /** The repo as it would be after the PR. */
  const finalFiles = (): Map<string, string> => {
    const files = new Map(roleSource.files);
    for (const file of [...shared.files, ...aiEdits.values()]) {
      if (file.content === null) files.delete(file.path);
      else files.set(file.path, file.content);
    }
    return files;
  };
  const leftoverErrors = () =>
    findLeftoverReferences(finalFiles(), identifiers, { impactPaths, excluded: sharedPaths });

  let leftovers = leftoverErrors();
  for (let pass = 0; pass < MAX_FIX_PASSES && leftovers.some((finding) => finding.severity === 'error'); pass += 1) {
    const errorPaths = [...new Set(leftovers.filter((finding) => finding.severity === 'error').map((finding) => finding.path.replace(/:\d+$/, '')))].filter(editable);
    if (errorPaths.length === 0) break;
    const answer = await callChangeFixAi<ModelChangeAnswer>(client, {
      runId: run.id,
      fixPass: pass + 1,
      leftoverCount: leftovers.filter((finding) => finding.severity === 'error').length,
      systemPrompt,
      userMessage: buildModelChangeUserMessage({
        run,
        repoFullName: roleHead.full_name,
        role,
        change,
        shared: shared.files,
        impact,
        batch: errorPaths.flatMap((path) => {
          const content = currentText(path);
          return content === null ? [] : [{ path, content }];
        }),
        batchIndex: 0,
        batchCount: 1,
        earlierSummaries: [...summaries],
        feedback,
        previous,
        leftovers: leftovers.filter((finding) => finding.severity === 'error'),
      }),
      schema: MODEL_CHANGE_SCHEMA,
    });
    takeAnswer(answer, new Set(errorPaths));
    leftovers = leftoverErrors();
  }
  findings.push(...leftovers);

  // Drop AI edits that end up identical to the original.
  for (const [path, edit] of aiEdits) {
    if (edit.content !== null && edit.content === roleSource.files.get(path)) aiEdits.delete(path);
  }
  const written = [...shared.files.map((file) => ({ path: file.path, content: file.content })), ...aiEdits.values()];
  const changed = written.filter((file): file is { path: string; content: string } => file.content !== null);
  findings.push(...checkEditedFiles({ role, files: changed, checks, known: new Set(changed.map((file) => file.path)) }));
  const deleted = written.filter((file) => file.content === null).map((file) => file.path);
  const remaining = [...finalFiles()].map(([path, content]) => ({ path, content }));
  findings.push(...findDanglingImports(deleted, remaining));

  await replacePrAgentEdits(client, run.id, [
    ...shared.files.map((file) => ({
      path: file.path,
      before_content: roleSource.files.get(file.path) ?? null,
      after_content: file.content,
      explanation: `Code Control: ${file.reason}`,
    })),
    ...[...aiEdits.values()].map((edit) => ({
      path: edit.path,
      before_content: roleSource.files.get(edit.path) ?? null,
      after_content: edit.content,
      explanation: edit.explanation,
    })),
  ]);
  const changeCount = shared.files.length + aiEdits.size;
  const done = await updateAgentRun(
    client,
    run.id,
    {
      status: changeCount === 0 ? 'no_change' : 'needs_review',
      summary: summaries.join(' ') || (changeCount === 0 ? 'Nothing in this repo uses what changed.' : 'Code Control wrote the shared files; no other code uses what changed.'),
      findings,
      output: {
        base_sha: roleHead.base_sha,
        from_version: change.from_version,
        to_version: change.to_version,
        migration_path: shared.migration_path,
        impact,
        notes,
        omitted_files: roleSource.omitted,
        shared_count: shared.files.length,
        edit_count: [...aiEdits.values()].filter((edit) => edit.content !== null).length,
        delete_count: [...aiEdits.values()].filter((edit) => edit.content === null).length,
        batches: batches.length,
      },
      finished_at: new Date().toISOString(),
      error: null,
    },
    ['running'],
  );
  if (!done) console.warn('⚠️ [model-change] Run left running state before it finished', { runId: run.id });
  console.log('✅ [model-change] Edits ready', { runId: run.id, role, shared: shared.files.length, edits: aiEdits.size, findings: findings.length });
};
