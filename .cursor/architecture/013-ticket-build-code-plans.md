# 013 – Ticket build code plans (exhaustive plan → compare-and-implement agents)

## Status

Accepted. Supersedes the plan step, contract editing and agent prompt of [011](./011-ticket-builds.md); the rest of 011 (systems, repos, sync, finalize) stands. Storage: ADR 025.

## Context

The plan step wrote one light blob ("short signatures are fine") into `contract_text` / `plan_text`, revise reused the same ledger with a `purpose` column, and the Cursor agent was told only to "implement this repository's plan". The team wants the plan they would write themselves (Context, Flow, folder tree per repo, full DDL, models, storage operations, API contracts, web state, AI prompts, implementation order, verification, out of scope), reviewed and revised from the My Ops Tracker ticket page, then implemented by agents that check the plan against the code first.

## Decision

```text
POST /ticket-builds {ops_ticket_id}      → build + repos + code plan v1 (planning) → CREATE prompt (background)
POST /ticket-builds/:id/revise {feedback}→ code plan v(n+1) {revised_from, feedback} → REVISE prompt (background)
                                           (no ready plan yet → a fresh plan with the CREATE prompt)
plan done → code plan ready + per-repo file plans; build plan_ready (summary/model/tokens mirrored)
POST /ticket-builds/:id/start            → approved_code_plan_id = newest ready plan;
                                           per included repo the plan changes: AGENT prompt → saved on the repo row → Cursor agent
```

- **Three prompts, `src/services/ticket-build-code-plans/`:**
  1. *Create* (`build-code-plan-system-prompt.ts`, `build-code-plan-user-message.ts`): exhaustive plan, one schema field per section (`code-plan-sections.ts`, `code-plan-schema.ts`), section rules in `code-plan-section-rules.ts`, a fixed shape example (`code-plan-format-example.ts`). Context from `load-ticket-build-context.ts` (repo trees, key docs, conventions, ops research without candidates).
  2. *Revise* (`build-code-plan-revise-*`): same context + `<current_plan>` + `<feedback>`; keep untouched parts word for word; keep renamed names consistent everywhere. Same schema.
  3. *Agent* (`build-code-plan-agent-prompt.ts`): role = compare the plan with the code, implement every file entry with the plan's names, follow the real layout where they differ, run the repo's verification, PR body with **Plan checklist**, **Plan deviations**, **Assumptions** and ticket/build/plan-version ids. Gets the whole shared plan verbatim, its repo's files and verification, sibling repos' file lists (context only) and the role's conventions.
- **One AI table trio per prompt:** create calls → `ticket_build_code_plan_ai_*`, revise calls → `ticket_build_code_plan_revise_ai_*` (no purpose column). The agent prompt is stored on `ticket_build_repos.agent_prompt`.
- **Model keys:** `ticket_build_code_plan` and `ticket_build_code_plan_revise` (Opus 5.5, effort high, 64k). `ticket_build_plan` is removed.
- **Normalization** (`normalize-code-plan.ts`): trims and caps (40k per section and per repo files), empty section → "None.", unknown/duplicate repo ids dropped, a missing included repo → no changes. It no longer changes `included` (that is the user's toggle); start builds included repos whose plan has `changes_needed`.
- **Stale plans** (`settle-stale-code-plan.ts`): newest plan `planning` > 30 min with no live job → plan failed + build `plan_failed` (also for pre-013 builds stuck in planning).
- **Edits:** plan text is not edited by hand (PATCH `/ticket-builds/:id` removed; PATCH `/ticket-build-repos/:id` takes `{ included }` only). Changes go through revise, so every version is a logged AI output.
- **Reads:** `GET /api/data/ticket-build-code-plans?ticket_build_id=` (versions, newest first), `GET …/:id/repos`, `GET …/:id/ai-calls` (both trios, tagged `create`/`revise`), `GET …/ai-calls/:kind/:exchangeId` (bodies). My Ops Tracker reads plans through the storage invoke route and calls create/get/revise/start through the gateway (storage migration 127).
- **AI costs:** both trios are listed under source `ticket_build_code_plan` (purpose = create/revise).

## Consequences

- Builds planned before 013 keep their `contract_text` / `plan_text` and `ticket_build_ai_*` rows (read-only); revising one writes a code plan with the create prompt.
- Plans are longer and slower (minutes); clients poll.
