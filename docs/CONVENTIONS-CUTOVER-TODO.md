# Conventions → conventions-manager: next steps

Background: [ADR 013](../.cursor/architecture/013-conventions-owned-by-conventions-manager.md). The code is on branch `conventions-from-conventions-manager` in six repos, all behind `CONVENTIONS_SOURCE` (still `local`). Merge order: conventions-manager storage → conventions-manager API → code-control storage → code-control API → both web apps.

## 1. Before cutover (blocking)

- [ ] **conventions-manager-web: the missing editing tools.** code-control's convention editors are hidden after cutover, so these must exist first. Follow the web ADRs (012 form inputs: zero-prop modals, builder slices, save thunks read `current*`).
  - [ ] "New convention" on the Conventions list: modal with key, domain, topic, title, statement, rationale, severity, status, check kind, sort order → `createConventionThunk`.
  - [ ] "Add example" on the convention detail Examples tab: title, correct/incorrect, language, file path hint, code, note → `createConventionExampleThunk`.
  - [ ] Codebase roles tab: add a role link (pick from unlinked active roles) → `createConventionCodebaseRoleThunk`; remove one → `deleteConventionCodebaseRoleThunk`.
  - [ ] Optional: a "Reason" field on edit forms, sent as `change_reason` (stored on the ledger row).
- [ ] **Smoke-test the code-control endpoints over HTTP.** So far they only pass typecheck:
  - [ ] Convention write routes answer 410 with `edit_url` when `CONVENTIONS_SOURCE=conventions-manager`, and still work in `local` mode.
  - [ ] `GET /api/health` shows `conventionsSource` / `conventionsManager`; stopping conventions-manager doesn't make it degraded.
  - [ ] `POST /api/data/agent-runs/template-sync` runs a sweep.
- [ ] **Load the code-control web convention pages** with `NEXT_PUBLIC_CONVENTIONS_SOURCE=conventions-manager`: no edit buttons, and the "Edit in Conventions Manager" link opens the right place. Its ESLint config is broken (pre-existing), so these files are unlinted.
- [ ] **Restart the main gateway (:3010).** It stopped during development; the parity run used a local stand-in.
- [ ] **Re-run parity through the real gateway:**
  ```
  npx ts-node scripts/compare-convention-sources/index.ts
  ```
  Expect `168/168 match` (or more checks if conventions were added).

## 2. Cutover runbook (studio)

1. Deploy conventions-manager storage and API:
   - [ ] `npm run db:apply-migrations -- 024` in conventions-manager storage (already applied on the studio DB; check).
   - [ ] Confirm `DISPATCHER_STOP_WORKERS_AFTER_PROXY=false` in the conventions-manager dispatcher `.env` (already set on the studio).
   - [ ] Restart the conventions-manager dispatcher so storage (:3205) and the API (:3206) load the new code; the running processes are still on the old code.
2. [ ] Smoke test through the gateway; expect 179 (or the current count):
   ```
   curl -H "x-dispatcher-gate-secret: $DISPATCHER_GATE_SECRET" $MAIN_GATEWAY_URL/conventions-manager/api/data/conventions | jq '.data | length'
   ```
3. [ ] **Freeze** convention edits in code-control.
4. [ ] Final import in conventions-manager storage. It is refused without the flag:
   ```
   npm run db:import-from-code-control -- --dry-run
   npm run db:import-from-code-control -- --allow-after-cutover
   ```
5. [ ] code-control storage: apply migration `124_conventions_owned_by_conventions_manager.sql`. It drops the propagations → local-ledger FK and keeps the local tables as the rollback copy.
6. [ ] code-control API `.env`: set `CONVENTIONS_SOURCE=conventions-manager` (plus the optional `CONVENTIONS_MANAGER_WEB_URL`), then restart.
7. [ ] code-control web `.env`: set `NEXT_PUBLIC_CONVENTIONS_SOURCE=conventions-manager` and `NEXT_PUBLIC_CONVENTIONS_MANAGER_WEB_URL`, then rebuild.
8. [ ] Verify after the switch:
   - [ ] Edit a convention in conventions-manager-web → a `convention_changes` row appears (origin `manual`). Within 5 minutes (or after the template-sync kick) code-control creates a propagation row and a template draft.
   - [ ] Run the convention agent → a `convention_change_requests` row appears with `source_app=code-control`; nothing is written to code-control's convention tables.
   - [ ] An AI-context snapshot request records a `convention_snapshot_fetches` row in `conventions_manager`.

**Rollback:** `CONVENTIONS_SOURCE=local` (and the web flag), then restart. Edits made in conventions-manager after cutover would need a reverse sync, so decide quickly.

## 3. Known gaps (accepted for now)

- Closing or rejecting change requests from code-control is a no-op: it needs `PATCH /api/data/convention-change-requests/:id`, which the conventions-manager dispatcher can't route (exact path matching). Close them in conventions-manager.
- Approving a convention-agent run records the decisions on the run (`output.decisions`); the owner applies them in conventions-manager by hand.
- `PATCH /convention-codebase-roles/:id` in conventions-manager writes no ledger row (POST and DELETE do).
- Import losses: about 170 source copy/variant counts read 1/0 instead of null; historic `source_type` folded into `convention_agent`; two applied agent changes lost `verdict`/`cited_key`; snapshot uses have no `software_system_id`.
- `scripts/agent-e2e` and `scripts/build-run-e2e` are pinned to `CONVENTIONS_SOURCE=local`.

## 4. Follow-ups

- [ ] Port `matchRoutePattern` into the conventions-manager dispatcher (`dispatcher-catalog-snapshot.ts`) so `:id` endpoints work; then wire up closing change requests.
- [ ] A review and accept flow for change requests in conventions-manager-web (accept → apply with a ledger row).
- [ ] An e2e variant of `agent-e2e` against conventions-manager.
- [ ] Per-caller gate secrets so the gateway audit shows `code-control` as the caller.
- [ ] After a soak period: drop code-control's local convention tables and the `local` code paths.
- [ ] Move AI-context rendering into conventions-manager (one renderer for every consumer).
- [ ] Clean up the throwaway databases `cm_ledger_test` and `cc_cutover_test` on the studio.
