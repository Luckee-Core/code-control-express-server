# 014 – Data model changes (change PRs)

## Status

Accepted.

## Context

Deliver opens the first PRs for a data model. Once a repo has merged a version, a new version cannot be delivered the same way: re-rendering would recreate tables that exist and drop hand-written code. A change also reaches far past the model files: the storage SQL, the API data wrappers, services and handlers, and the web pages and props that read a renamed or removed field.

## Decision

```text
approved vN ── compare with the delivered version (baseline) ──▶ change set
GET  /api/data/data-model-changes?proposal_id=   view: change, issues, migration preview, per-repo delivery + run
POST /api/data/data-model-changes/start { proposal_id, confirm_drops }
  per role (storage, express, web): data_model_deliveries(kind 'change', from_proposal_id) + agent_runs(agent 'model_change')
run-model-change-agent (one repo):
  read source at the default-branch head
  → shared files (deterministic): storage migration, model files patched from storage, codegen files for new tables
  → impact scan (entity files + one import hop) → Claude edits in batches by layer
  → checks: syntax, file conventions, dangling imports, leftover scan → one fix pass → needs_review
review: Revise / Reject / Approve and open PR (branch code-control/data-model-change-vN)
all change PRs merged → model rows (storage/express/web) recorded merged, delivery_source 'change'
  → the API and page tabs offer the version as an update (ADR 015)
```

- **Baseline:** the proposal of the newest merged `model` delivery to the storage repo (`find-change-baseline`): an import, a codegen PR or an earlier change. A started change keeps its baseline in `from_proposal_id`. No baseline → use Deliver.
- **Renames are recorded** as `renamed_from` on proposed tables and columns (revise sees the delivered schema). A rename becomes `ALTER … RENAME` and keeps data; a drop needs `confirm_drops`.
- **Change set** (`compute-data-model-change`) compares resolved columns (`buildRenderColumns`), so lifecycle and vocabulary defaults compare as SQL. For an imported baseline an empty default or delete rule means unknown: only a value set in the target counts.
- **Validation** (`validate-data-model-change`): unconfirmed drops, an entity rename, NOT NULL without a default, an added table referencing a missing one are errors; a bogus `renamed_from`, type casts and removed enum values are warnings.
- **Migration** (`render-change-migration`): renames first, then add / alter / constraints / indexes, drops last. Everything except renames uses `IF [NOT] EXISTS`. No SQL functions or triggers (storage ADR 010). Numbered after the storage repo's migrations and after the codegen CREATE TABLE migrations of new tables.
- **Model files are patched, never regenerated** (`patch-model-file`, TypeScript AST on storage's copy) so hand-written types stay. The patched text is written to every repo that has the file (a differing copy is replaced, with a warning). A database-only change writes no model file. New tables get codegen model files for those tables only; their CRUD comes from the API tab's update (ADR 015), except in repos with hand-written CRUD, where the change writes it and records `crud` too (ADR 016).
- **The agent never edits shared files**: edits to them, or to files it was not given, are dropped with an `agent.scope` warning.
- **Leftover scan** (`find-leftover-references`, key `model_change.leftover`): the old table name anywhere outside `migrations/`, gone columns and removed enum values in the files that use the table. A column name another table still has is only a warning in files that also use that table. Errors trigger one fix pass and show in review.
- **Approve** refuses when an edited file changed on the default branch since the agent read it (use Revise). Reject closes that repo's change delivery; Create PRs starts it again. Later fixes on an open change PR use the PR agent (Update PR).
- **Deliver** for `model` still refuses repos that merged an earlier version and points to Changes.
- **Service:** `src/services/data-model-changes/`; AI config `model_change_agent`.
- **AI tables:** the edit batches and the fix pass log to their own trios, `data_model_change_edit_ai_*` and `data_model_change_fix_ai_*` (`call-change-edit-ai`, `call-change-fix-ai`), not `ai_exchanges` (ADR 016).

## Consequences

- Running the migration stays manual (the storage PR body gives the command).
- Composite uniques, expression indexes and dispatcher seeds for renamed operations are not handled.
