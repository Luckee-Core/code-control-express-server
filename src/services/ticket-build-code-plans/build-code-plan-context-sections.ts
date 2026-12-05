import type { TicketBuildContext } from '../ticket-builds/types';

const section = (tag: string, body: string): string => `<${tag}>\n${body.trim()}\n</${tag}>`;

/**
 * The context both code plan prompts start from: the ticket, earlier ops research (background), each
 * included repo (id, role, key docs, file tree, conventions) and the system name. Pure.
 */
export const buildCodePlanContextSections = (context: TicketBuildContext): string[] => {
  const { build } = context;
  const parts: string[] = [
    section(
      'ticket',
      [`Title: ${build.ops_ticket_title}`, `Description: ${build.ops_ticket_description?.trim() || '(none)'}`].join('\n'),
    ),
  ];

  if (context.research) {
    const lines = [context.research.summary ?? ''];
    for (const part of context.research.parts) {
      lines.push(`- [${part.layer}] ${part.title}: ${part.description}`);
    }
    parts.push(section('earlier_research', `High-level research done earlier for this ticket (background only):\n${lines.join('\n')}`));
  }

  for (const repo of context.repos) {
    const lines = [
      `software_system_repo_id: ${repo.repo.software_system_repo_id}`,
      `repo: ${repo.repo.repo_full_name}`,
      `role: ${repo.roleName}${repo.roleDescription ? ` — ${repo.roleDescription}` : ''}`,
    ];
    if (repo.readError) lines.push(`(Could not read this repo: ${repo.readError})`);
    for (const doc of repo.docs) lines.push('', `### ${doc.path}`, doc.text);
    if (repo.tree.length > 0) {
      lines.push('', `### File tree${repo.treeTruncated ? ' (truncated)' : ''}`, repo.tree.join('\n'));
    }
    if (repo.conventionsText) lines.push('', '### Conventions for this role', repo.conventionsText);
    parts.push(section('repo', lines.join('\n')));
  }

  parts.push(section('system', `Software system: ${context.systemName}. Plan only for the repos above.`));
  return parts;
};
