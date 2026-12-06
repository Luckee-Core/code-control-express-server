import type { DataModelProposalContent, ProposedTable } from '../../model/data-model-proposal';
import type { CanonicalDataClient } from '../canonical-data-client';
import { renderForRepo, type CodegenRole, type CodegenVocabulary } from '../codegen';
import type { RepoHead } from '../data-model-deliveries/read-repo-render-state';
import type { ChangeIssue, SharedFile } from './types';

/**
 * Codegen files for tables the change adds, rendered for these tables only: their CREATE TABLE
 * migration (storage) and model files with barrel/seed wiring (kind model). Their data access comes
 * from the API tab's update once the change merges (ADR 015), except in repos with hand-written
 * (imported) CRUD, where the API tab never updates: those get the new tables' CRUD here (kind crud,
 * ADR 016). Existing tables are never re-rendered. Wiring that cannot find its anchor becomes an
 * issue for the agent to finish by hand.
 */
export const renderNewTableFiles = async (input: {
  client: CanonicalDataClient;
  role: CodegenRole;
  tables: ProposedTable[];
  allTables: ProposedTable[];
  vocabulary: CodegenVocabulary;
  version: number;
  head: RepoHead;
  /** The repo's CRUD is hand-written (imported): render the new tables' CRUD too. */
  handWrittenCrud?: boolean;
}): Promise<{ files: SharedFile[]; issues: ChangeIssue[] }> => {
  if (input.tables.length === 0) return { files: [], issues: [] };
  const content: DataModelProposalContent = { summary: '', tables: input.tables, excluded: [], open_questions: [] };
  const files: SharedFile[] = [];
  const issues: ChangeIssue[] = [];
  for (const kind of ['model', ...(input.handWrittenCrud ? (['crud'] as const) : [])] as const) {
    const result = await renderForRepo({
      client: input.client,
      kind,
      role: input.role,
      content,
      vocabulary: input.vocabulary,
      version: input.version,
      checks: [],
      head: { ref: input.head.ref, base_sha: input.head.base_sha },
    });
    for (const file of result.files) {
      files.push({ path: file.path, content: file.content, reason: `new table (${kind} template ${file.manifest_id})` });
    }
    for (const finding of result.findings.filter((item) => item.severity === 'error')) {
      issues.push({ severity: 'warning', table: '', column: '', message: `${finding.path}: ${finding.message} (wire it up by hand)` });
    }
  }
  return { files, issues };
};
