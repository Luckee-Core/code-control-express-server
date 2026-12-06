# 016 – Hand-written CRUD lineage, change agent AI tables, JSONB in AI ledgers only

## Status

Accepted (2026-12-06).

## Context

ADR 015 moved new-table data access (CRUD) out of the Data model change flow into the API tab's update, which renders template CRUD for every table. An imported project (twitter) has hand-written CRUD: an API update there would add a second, parallel data layer next to the real one. The change agent also logged both of its prompts into the shared `ai_exchanges` table with a `purpose` column, against the rule of one AI trio per prompt. And JSONB was "limited" but allowed anywhere.

The AI API-review plan from the ticket-build session (57609cfe) is superseded by this ADR plus ADR 015: no AI review is needed when the hand-written lineage never gets template CRUD.

## Decision

**Hand-written CRUD lineage** (`data-model-deliveries/has-hand-written-crud.ts`): a repo is hand-written when its history has a merged `delivery_source = 'import'` row and no merged `crud` row with `delivery_source = 'pr'`. A later real CRUD PR leaves the lineage.

- `resolve-target-state` gives the API tab's target `managed_by: 'change'`, no baseline and no `update_from` for those repos. Preview answers 409; Deliver skips the repo as unchanged (409 when it was the only role asked for).
- The change flow writes CRUD for **new tables** in those repos (`renderNewTableFiles({ handWrittenCrud })`), and `sync-change-deliveries` records `model` and `crud` (`recordedKinds(true)`) when the change merges; other repos record `model` only (ADR 014).
- Page tabs stay manual for imported repos.

**Gateway routes for hand-written repos:** the storage change PR also gets the route exposure migration (ADR 015 Gateway exposure) for added and dropped tables, when the project has a dispatcher.

**Change agent AI tables** (storage migration 128, storage ADR 026): `data_model_change_edit_ai_*` (one per batch, `batch_index`) and `data_model_change_fix_ai_*` (`fix_pass`, `leftover_count`). `callChangeEditAi` / `callChangeFixAi` record each call on success and failure and add the tokens to the run (`agent-runs/add-run-usage.ts`, also used by `callAgentAi`). Reads: `GET /api/data/data-model-changes/runs/:runId/ai-calls` and `…/ai-calls/:kind/:exchangeId`; the software system's AI costs list them as `model_change_agent` (`edit · batch N`, `fix · pass N`). Older runs' rows stay in `ai_exchanges` and still show.

**JSONB only in AI ledger tables:** lint rule `jsonb_ai_ledger_only` flags any `jsonb` column on a table whose archetype is not `ai_ledger`. Storage migration 129 updates the `jsonb` column-type text; `scripts/conventions/jsonb-ai-ledger-only.ts` updates `dm.col.jsonb_limited` (severity `never`, the new rule) and `dispatcher.catalog.seed_storage_paths` through the API so `convention_changes` records them.

## Consequences

- A hand-written repo that wants template CRUD needs a real API delivery (it then leaves the lineage).
- The old lint rule `jsonb_not_filtered` stays for convention rows that still name it.
- Run `npx ts-node scripts/conventions/jsonb-ai-ledger-only.ts --api <express URL>` once after migration 129.
