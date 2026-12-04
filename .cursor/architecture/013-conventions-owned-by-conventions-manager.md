# 013 – Conventions owned by conventions-manager (read through the main gateway)

**Status:** accepted (2026-12). Switch: `CONVENTIONS_SOURCE` (`local` until cutover, then `conventions-manager`).

## Decision

Conventions (domains, topics, conventions, role links, examples, sources, data-model vocabularies, the change ledger and AI-context snapshots) are **owned by conventions-manager**. Code Control is a **read-only consumer**, like every other app. It reads conventions-manager's **API express** through the studio main gateway:

```
code-control-express-server
  → MAIN_GATEWAY_URL/conventions-manager/api/data/{table}   (x-dispatcher-gate-secret = DISPATCHER_GATE_SECRET)
  → conventions-manager dispatcher :3204 → API :3206 → storage :3205 → Postgres conventions_manager
```

The paths are exposed by conventions-manager storage migration `024_dispatcher_exposed_endpoints_conventions_api.sql`. This follows the two-project-ids-in-one-process pattern of [010](010-hybrid-crm-ops-tracker.md): code-control's own storage stays on `MAIN_GATEWAY_PROJECT_ID`, and conventions use `CONVENTIONS_MANAGER_GATEWAY_PROJECT_ID`.

## Rules

1. **Swap at the data-wrapper layer.** Each convention wrapper in `src/data/{conventions, convention-*, column-types, standard-columns, lifecycle-options, table-archetypes}` branches on `isConventionsManagerSource()`. Callers (agents, codegen, context renderers, routes) don't change. The conventions-manager versions live in `src/services/conventions-manager-client/reads/`.
2. **List endpoints only, no `:id` URLs.** The project dispatcher matches catalog paths exactly, so `/api/data/conventions/:id` would pass the gateway and then 404. Reads use `GET /api/data/{table}` with at most one id query filter, and filter the rest in memory. The data is small (~180 conventions).
3. **Map back to code-control's key-based types** (`src/services/conventions-manager-client/map/`), reversing the conventions-manager import exactly, with the **same ordering** as code-control storage's list queries. `scripts/compare-convention-sources` proves parity, including the rendered context **text and hash** for every domain × role.
4. **Cache the catalog** (the 9 catalog tables) in memory for `CONVENTIONS_CATALOG_CACHE_MS`, with single-flight. If a refresh fails, the stale copy is served with a ⚠️ log. With no copy the call throws. **Never fall back silently to local storage.** The ledger, snapshots and fetches are read per request.
5. **Read-only.** In `conventions-manager` mode:
   - The convention write routes answer **410** with `edit_url` (`rejectConventionWriteHandler`).
   - The write wrappers reject with `ConventionsReadOnlyError`.
   - Edits happen in the conventions-manager web app, and conventions-manager writes the ledger row in the same transaction (its `*WithChange` storage operations).
6. **What code-control may still write there, as a consumer:** `convention-snapshots` and `convention-snapshot-fetches` (AI-context snapshots), and `convention-change-requests` (convention-agent proposals and template-agent reverts). Nothing else.
7. **Convention agent.** Proposals become change requests (`source_app=code-control`, `source_record_external_id` = run id). The full proposal is kept in `evidence_json.code_control_proposal`, so `listConventionChanges` returns them in proposal form next to the applied ledger. Approving a run records the decisions and closes the run; the owner accepts the requests in conventions-manager. Closing requests from here needs `PATCH /:id`, which isn't reachable, so `closeProposedConventionChanges` is a logged no-op.
8. **Template propagation stays in code-control.** `convention_change_propagations` keeps pointing at ledger ids, which now live in conventions-manager (storage migration 124 drops the local FK). Unpropagated = conventions-manager ledger (non-migration) minus `listPropagatedConventionChangeIds()`. Edits no longer happen here, so a poller sweeps every `CONVENTION_SYNC_INTERVAL_MS`. `POST /api/data/agent-runs/template-sync` runs a sweep now.
9. `repo_roles` **stays local**. It carries codegen fields (`repo_type`, `template_env_key`, `name_pattern`). Convention role scoping uses conventions-manager's `codebase_roles` keys.

## Known differences from local mode (accepted)

- Example and source ids are new uuids (the import didn't keep them).
- Source `copy_count`/`variant_count` that were null are 1/0.
- Historic ledger `source_type`: the import folded `delivery_revision`, `template_change`, `convention_agent` and `template_agent` into origin `agent`, which reads back as `convention_agent`. Two applied agent changes lost `verdict`/`cited_key`.
- Snapshot uses have no `software_system_id`. The consumer is stored as `consumer_record_external_id = '<consumer_type>:<consumer_id>'`.

## Rollback

Set `CONVENTIONS_SOURCE=local` and restart. The local convention tables are frozen, not dropped, so they are the rollback copy. Edits made in conventions-manager after cutover would need a reverse sync, so decide quickly.

## Env

`CONVENTIONS_SOURCE`, `CONVENTIONS_MANAGER_GATEWAY_PROJECT_ID`, `CONVENTIONS_MANAGER_REQUEST_TIMEOUT_MS`, `CONVENTIONS_CATALOG_CACHE_MS`, `CONVENTION_SYNC_INTERVAL_MS`, `CONVENTIONS_MANAGER_WEB_URL`, plus `MAIN_GATEWAY_URL` and `DISPATCHER_GATE_SECRET` from 009/010.
