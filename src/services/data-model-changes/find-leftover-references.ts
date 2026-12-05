import type { AgentRunFinding } from '../../model/agent-run';
import { hasLiteral, hasWord, usesField } from './field-uses';
import type { ImpactIdentifiers } from './types';

const finding = (severity: AgentRunFinding['severity'], path: string, line: number, message: string): AgentRunFinding => ({
  severity,
  path: `${path}:${line}`,
  message,
  convention_key: 'model_change.leftover',
});

/**
 * After the edits: uses of names the change removed that are still in the repo. The old table name
 * anywhere outside migrations/ (older migrations keep it), old type names anywhere, and renamed or
 * dropped columns / removed enum values in the files that use the table. A column name that another
 * table still has is only a warning in files that also use that table. Errors send the agent back for
 * a fix pass and show in review. Pure.
 */
export const findLeftoverReferences = (
  files: Map<string, string>,
  identifiers: ImpactIdentifiers,
  context: { impactPaths: Set<string>; excluded: Set<string> },
): AgentRunFinding[] => {
  const findings: AgentRunFinding[] = [];
  for (const [path, text] of files) {
    if (path.startsWith('migrations/') || context.excluded.has(path)) continue;
    const lines = text.split('\n');
    for (const table of identifiers.tables) {
      const tableRenamedOrDropped = table.new_table !== table.table;
      lines.forEach((line, index) => {
        if (tableRenamedOrDropped && hasWord(line, table.table)) {
          findings.push(finding('error', path, index + 1, `Still uses table ${table.table}${table.new_table ? ` (now ${table.new_table})` : ' (dropped)'}.`));
        }
        if (!table.new_table) {
          for (const name of table.type_names) {
            if (hasWord(line, name)) findings.push(finding('error', path, index + 1, `Still uses ${name} (table ${table.table} is dropped).`));
          }
        }
      });
      if (!context.impactPaths.has(path)) continue;
      lines.forEach((line, index) => {
        for (const field of table.gone_fields) {
          if (!usesField(line, field)) continue;
          const owners = table.field_owners[field] ?? [];
          const ambiguous = owners.some((owner) => hasWord(text, owner));
          const others = [...new Set(owners.filter((owner) => /^[a-z0-9_]+$/.test(owner)))];
          findings.push(
            finding(ambiguous ? 'warning' : 'error', path, index + 1, `Still uses ${table.table}.${field}${ambiguous ? ` (or ${others.join('/')}.${field}, which still exists)` : ''}.`),
          );
        }
        for (const value of table.removed_enum_values) {
          if (hasLiteral(line, value)) findings.push(finding('warning', path, index + 1, `Still uses removed value '${value}' of ${table.table}.`));
        }
      });
    }
  }
  return findings;
};
