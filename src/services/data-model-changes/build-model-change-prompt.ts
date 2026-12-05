import type { AgentRun, AgentRunFinding, PrAgentEdit } from '../../model/agent-run';
import { fenceFile } from '../agent-runs/file-text';
import { describeChange } from './describe-change';
import type { DataModelChangeSet, ImpactFile, SharedFile } from './types';

export { PR_AGENT_SCHEMA as MODEL_CHANGE_SCHEMA, type PrAgentAnswer as ModelChangeAnswer } from '../pr-agent/build-pr-agent-prompt';

/** System prompt: implement one repo's part of a data-model change; shared files are fixed. */
export const buildModelChangeSystemPrompt = (conventionsText: string): string =>
  [
    'You are the data-model change agent in Code Control. A data-model version changed (tables or columns renamed, added, dropped or retyped). You update one repository so its code matches the new version.',
    '',
    'Rules:',
    '- Code Control already wrote the migration and the model files (listed under "Files Code Control writes"). They are final: never return edits for them, and use their names and types exactly.',
    '- Update every use listed under "Where the change is used" in the files you are given: SQL strings (table and column names), property access, object literals, destructuring, form fields, table column keys, props and their types.',
    '- A renamed table or column: rename every use. A dropped column: remove the code that reads or writes it, and say in notes what a page or endpoint no longer shows or accepts. A dropped table: remove the code that only exists for it.',
    '- A column whose type, nullability or allowed values changed: adjust code that depends on it (null checks, parsing, switch cases on removed values).',
    '- A column name can belong to several tables: only change uses that belong to the changed table.',
    '- Keep behaviour otherwise. No refactors, no new features, keep the existing style (naming, quotes, formatting, logging, JSDoc).',
    '- Return the complete new content of every file you change; leave unchanged files out. You can only edit or delete the files you were given.',
    '- Do not create, edit or delete Markdown (.md) files.',
    '',
    '# Conventions for this repo role',
    '',
    conventionsText,
  ].join('\n');

/** User message for one batch of files. */
export const buildModelChangeUserMessage = (input: {
  run: AgentRun;
  repoFullName: string;
  role: string;
  change: DataModelChangeSet;
  shared: SharedFile[];
  impact: ImpactFile[];
  batch: Array<{ path: string; content: string }>;
  batchIndex: number;
  batchCount: number;
  earlierSummaries: string[];
  feedback: string;
  previous: Array<{ run: AgentRun; edits: PrAgentEdit[] }>;
  leftovers: AgentRunFinding[];
}): string => {
  const batchPaths = new Set(input.batch.map((file) => file.path));
  const lines: string[] = [
    `# Data-model change v${input.change.from_version} → v${input.change.to_version}`,
    `Repository ${input.repoFullName} (role ${input.role}).${input.batchCount > 1 ? ` Batch ${input.batchIndex + 1} of ${input.batchCount}.` : ''}`,
    '',
    '## Change',
    ...describeChange(input.change),
    '',
    '## Files Code Control writes (final, do not edit)',
  ];
  for (const file of input.shared) {
    if (file.content === null) lines.push(`- ${file.path} (deleted: ${file.reason})`);
    else if (file.path.startsWith('src/model/')) lines.push(fenceFile(file.path, file.content));
    else lines.push(`- ${file.path} (${file.reason})`);
  }
  lines.push('', '## Where the change is used (files in this batch)');
  for (const file of input.impact.filter((item) => batchPaths.has(item.path))) {
    lines.push(`- ${file.path}`);
    for (const match of file.matches.slice(0, 30)) lines.push(`  - line ${match.line} [${match.identifiers.join(', ')}]: ${match.text}`);
  }
  if (input.earlierSummaries.length > 0) {
    lines.push('', '## Earlier batches in this run (already done)', ...input.earlierSummaries.map((summary) => `- ${summary}`));
  }
  if (input.run.instructions?.trim()) lines.push('', '# Extra instructions', input.run.instructions.trim());
  if (input.feedback.trim()) lines.push('', '# Feedback from the reviewer', input.feedback.trim());
  for (const { run, edits } of input.previous) {
    lines.push('', `# Earlier attempt (v${run.version}, ${run.status})`, run.summary || '(no summary)');
    if (edits.length > 0) lines.push(`Files changed: ${edits.map((edit) => edit.path).join(', ')}`);
    if (run.decision_note?.trim()) lines.push(`Reviewer: ${run.decision_note.trim()}`);
  }
  if (input.leftovers.length > 0) {
    lines.push('', '# Still uses old names (fix these)', ...input.leftovers.map((finding) => `- ${finding.path}: ${finding.message}`));
  }
  lines.push('', '# Files to update (current content)');
  for (const file of input.batch) lines.push(fenceFile(file.path, file.content));
  return lines.join('\n');
};
