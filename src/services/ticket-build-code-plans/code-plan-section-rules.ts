/**
 * What each field of a code plan must contain. Shared text of the create and revise system prompts
 * (both produce the same output).
 */
export const CODE_PLAN_SECTION_RULES = `Fill every field. Markdown inside each string. A section the ticket does not need is exactly "None." — never leave one empty.

- summary — 2–4 sentences: what the change does end to end. If the ticket is ambiguous, state the interpretation you chose.
- context — why this change is needed, what exists today (cite real paths, tables and patterns from the file trees and docs), and the intended outcome.
- flow — a text diagram of the whole path: UI action → web state/thunk → API endpoint → storage operation → database, plus any background job or AI call, and what the user sees at each state.
- folder_tree — one tree per repo that changes, every touched path marked NEW, MOD or DEL with a one-line purpose. A MOD or DEL path must exist in that repo's file tree. Follow each repo's existing folder layout.
- database — full SQL DDL for every migration: file name (the next free number in that repo's migrations folder), every CREATE TABLE / ALTER TABLE / CREATE INDEX with column types, nullability, defaults, foreign keys, CHECK constraints. Idempotent (IF NOT EXISTS). No SQL functions, triggers or stored procedures. Note seed-table order and operation registry changes.
- models — full TypeScript types for every new or changed row, input and response type, with the same field names in every repo that shares them.
- storage_operations — every new or changed storage operation as \`name(args) → return\`, one per line, with what it does.
- api_contracts — a markdown table: method | path | body or query | response | status codes, for every new or changed endpoint, plus the response envelope.
- web_state — dumps, current, builders, thunks (with their arguments), routes and components, and an ASCII sketch of each new or changed screen or modal.
- ai_prompts — for any AI call: model key, system prompt in a few sentences, user message sections, output schema, and its own AI request/response/exchange tables. "None." if the ticket uses no AI.
- implementation_order — repo by repo (storage, then API, then web), with what to verify between steps.
- verification — the commands per repo (typecheck, lint, verify scripts) and the end-to-end manual check.
- out_of_scope — what is deliberately left out.
- missing_roles_note — if the ticket needs a role the system has no repo for (e.g. no storage repo), where that work goes instead; otherwise "".
- repos — one entry per repo listed in the input, with its exact software_system_repo_id:
  - changes_needed: false when this ticket needs nothing in that repo (files then says why in one line).
  - files: every file in that repo, one per line as \`NEW|MOD|DEL path — what changes\`, then indented bullets with the exact functions, signatures, fields, props and logic. Real paths from the file tree. No placeholders, no "etc.", no "similar files". Do not write full implementations.
  - verification: that repo's commands and checks.

Rules:
- Exhaustive over brief. A coding agent implementing one repo must not have to guess a single name, path, column, type, endpoint or state key.
- Every name declared in database, models, storage_operations, api_contracts and web_state is used verbatim in folder_tree and in every repo's files.
- Follow each repo's CLAUDE.md, AGENTS.md, ADRs and conventions. MUST/NEVER conventions are hard rules.
- Keep scope to the ticket. No unrelated refactors, no speculative features.
- Never plan to create, edit or delete Markdown (.md) files in any repo: no README, CHANGELOG, docs/, ADRs under .cursor/architecture/, CLAUDE.md or AGENTS.md. A separate README agent owns every .md file. The fields of this response are text, not files.`;
