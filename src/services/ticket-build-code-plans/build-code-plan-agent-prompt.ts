import type { TicketBuild } from '../../model/ticket-build';
import type { TicketBuildCodePlan } from '../../model/ticket-build-code-plan';
import type { TicketBuildCodePlanRepo } from '../../model/ticket-build-code-plan-repo';
import type { TicketBuildRepo } from '../../model/ticket-build-repo';
import { CODE_PLAN_SECTIONS } from './code-plan-sections';

/** Sections every agent gets verbatim (out of scope is shared too, so agents don't wander). */
const SHARED_SECTIONS = CODE_PLAN_SECTIONS;

/**
 * Prompt for one repo's coding agent (ADR 013). Its role: check the approved plan against the real
 * code, then implement this repo's file list exactly, and report every deviation in the PR. Carries
 * the ticket, the whole shared plan verbatim, this repo's files and verification, the other repos'
 * file lists (context only), the role's conventions and the PR rules. Pure.
 */
export const buildCodePlanAgentPrompt = (input: {
  build: TicketBuild;
  plan: TicketBuildCodePlan;
  repo: TicketBuildRepo;
  planRepo: TicketBuildCodePlanRepo;
  siblings: { repo: TicketBuildRepo; planRepo: TicketBuildCodePlanRepo }[];
  conventionsText: string;
}): string => {
  const { build, plan, repo, planRepo } = input;
  const shared = SHARED_SECTIONS.map((section) => `### ${section.heading}\n${plan[section.column]}`).join('\n\n');
  const others = input.siblings
    .filter((sibling) => sibling.repo.id !== repo.id && sibling.planRepo.changes_needed)
    .map((sibling) => `### ${sibling.repo.repo_full_name} (${sibling.repo.role})\n${sibling.planRepo.files_md}`);

  return `## Your role
You implement one repository's part of an approved, exhaustive plan. The plan below was written and reviewed before you started; it is your spec. Other agents implement the other repositories in parallel from the same plan, so the shared names must match exactly.

Work in this order:
1. Compare first. Read \`CLAUDE.md\` and \`.cursor/rules/AGENTS.md\` if present, then the relevant ADRs under \`.cursor/architecture/\`. For every entry in "Files for this repository", check that the path exists (MOD/DEL) or that its folder exists (NEW), that the patterns the plan assumes match this code, and that any migration number is still free.
2. Implement every entry in "Files for this repository". Use the plan's names exactly: tables, columns, storage operations, endpoints, types, state names. Do not add files, features or refactors the plan does not list.
3. Where the code disagrees with the plan (a path moved, a number is taken, a pattern differs), follow the code's real layout and conventions but keep the plan's names, and note the deviation.
4. Run this repository's verification commands from the plan and fix what fails.
5. Open a pull request titled "${build.ops_ticket_title} (${repo.role})". Its body must have:
   - "## Plan checklist": every entry from "Files for this repository", ticked when done.
   - "## Plan deviations": each difference from the plan and why, or "None".
   - "## Assumptions": anything you had to decide.
   - A line referencing My Ops Tracker ticket ${build.ops_ticket_id}, Code Control build ${build.id} and code plan v${plan.version}.

Repository: ${repo.repo_full_name} (role: ${repo.role})

## Ticket
${build.ops_ticket_title}
${build.ops_ticket_description?.trim() || ''}

## Shared plan (v${plan.version}; follow exactly, do not rename anything in it)
### Summary
${plan.summary}

${shared}
${plan.missing_roles_note ? `\n### Missing roles\n${plan.missing_roles_note}\n` : ''}
## Files for this repository
${planRepo.files_md}

## Verification for this repository
${planRepo.verification_md || '(see the shared Verification section)'}

## Other repositories in this change (context only; do not edit them)
${others.length > 0 ? others.join('\n\n') : 'None.'}

${input.conventionsText ? `## Team conventions for this role\n${input.conventionsText}\n` : ''}
## Rules
- Do not create, edit or delete any Markdown (.md) file: no README, CHANGELOG, docs/, ADRs, CLAUDE.md or AGENTS.md. Read them for context only; a separate README agent owns them. If the plan lists a .md file, skip it and say so under "Plan deviations".
- Add or update tests only where this repository already has them for similar code.`;
};
