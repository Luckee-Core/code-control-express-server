# Studio rollout: generated code updates, hand-written CRUD, change AI tables, gateway routes (2026-12-06)

Run these on the studio, in order. Everything is merged to `main` in each repo:

| Repo | PR |
|---|---|
| code-generator-storage-server | #16 (migrations 125–129) |
| code-control-express-server | #18 |
| code-control (web) | #21 |
| express-server-template / express-storage-server-template | #6 / #7 (Code Control renders from their `main`, nothing to pull on the studio) |
| luckee-hub-express-server | #16 |
| feature-list-manager-express-dispatcher-server / -storage-express-server | #2 / #4 |

ADRs: express 015 and 016, storage 026, web 043.

## 1. Pull

```bash
for repo in code-generator-storage-server code-control-express-server code-control; do
  git -C "$STUDIO_REPOS_ROOT/code-control/$repo" checkout main && git -C "$STUDIO_REPOS_ROOT/code-control/$repo" pull
done
```

Also pull `main` in the hub (`luckee-hub-express-server`) and in the Feature List Manager (FLM) repos
`feature-list-manager-express-dispatcher-server` and `feature-list-manager-storage-express-server`.
Adjust the paths if your checkouts live elsewhere.

## 2. Code Control migrations

In `code-generator-storage-server`:

```bash
npm run db:apply-migrations -- 125 126 127 128 129
```

All five are idempotent, so re-running one that already ran is fine.

| # | What it adds |
|---|---|
| 125–127 | Ticket build code plans and their AI tables |
| 128 | `data_model_change_edit_ai_*` and `data_model_change_fix_ai_*` (the change agent's own AI tables) |
| 129 | `jsonb` column type text: AI ledger tables only |

Check:

```sql
SELECT count(*) FROM information_schema.tables WHERE table_name LIKE 'data_model_change_%_ai_%';  -- 6
```

## 3. Restart Code Control

Restart Code Control storage, express and web (through the gateway, or `npm run start` in each).

## 4. Convention edits (once, after migration 129)

In `code-control-express-server`, with express running:

```bash
npx ts-node scripts/conventions/jsonb-ai-ledger-only.ts --api http://127.0.0.1:<code-control express PORT>
```

Expected output: `✅ dm.col.jsonb_limited: …` and `✅ dispatcher.catalog.seed_storage_paths: …`. A second run prints
`already up to date`. The edits are recorded in `convention_changes` (source `manual`).

## 5. FLM dispatcher `.env`

The dispatcher now reads CORS origins from `CORS_ALLOWED_ORIGINS`. Without it, the dispatcher web is blocked.
Add this line to `feature-list-manager-express-dispatcher-server/.env`:

```env
CORS_ALLOWED_ORIGINS=http://127.0.0.1:3215,http://localhost:3215
```

Then restart the FLM dispatcher. Its `dispatcher.services.json` now also starts the API with
`CANONICAL_DATA_ACCESS_MODE=direct` and `STORAGE_URL=http://127.0.0.1:3213`, so the API `.env` no longer needs them.

## 6. Ticket build 404 check

On the Code Control database:

```sql
SELECT method, path, enabled FROM dispatcher_exposed_endpoints
 WHERE project_id = 'code-control' AND path LIKE '/api/data/ticket-builds%';
```

Expect 4 rows, all enabled. Restart Code Control's dispatcher, then retry **Create code plan** from ops. If it still
404s, copy the gateway's log line for the request.

## 7. Hub ports for FLM

Superseded (2026-12-12): Code Control no longer assigns ports. Project dispatchers, their webs, storage and the
API get the next free port from whoever starts them (main gateway ADR 017, storage migration 130). Skip this step.

## 8. Live test: twitter (imported, hand-written CRUD)

Set twitter up on the studio first: `docs/studio-setup.md` in `twitterx-manager-express-server`.

1. Data model tab: **Revise** (the "Fix the N convention findings" box is on), then **Approve**.
2. **Changes → Create PRs**. Open a run: the AI calls list shows `edit · batch N` (and `fix · pass N` if a fix
   pass ran).
3. API tab: each repo reads **Hand-written (imported)** with no Deliver or Review button.
4. Approve and merge the change PRs, then run twitter's storage migration `006`.

## 9. Live test: FLM (generated CRUD)

1. Data model v2 (the four snapshot tables) → **Changes → Create PRs** → merge.
2. API tab: **Review update** per repo. The storage update shows `Gateway: +N routes exposed` and includes
   `migrations/NNN_expose_api_routes_v2.sql`.
3. Merge, then run FLM's storage migrations.
4. Layout, List, Detail and Dashboard tabs: **Review update** → merge.
5. Through the gateway:

   ```bash
   curl http://<studio>:3010/feature-list-manager/api/data/feature-list-snapshots
   ```

   An `/:id` route works too (`…/feature-list-snapshots/<id>`).

## What changed, in one line each

- **Hand-written CRUD lineage:** repos imported with their own CRUD are updated by Data model changes, never by
  the API tab (express ADR 016).
- **Change agent AI tables:** edit and fix calls log to their own tables, not `ai_exchanges` (storage ADR 026).
- **Gateway routes:** the first Dispatcher delivery and later API updates add `/api/data/...` rows, and disable those
  of removed tables (express ADR 015).
- **JSONB:** an error outside `ai_ledger` tables (lint rule `jsonb_ai_ledger_only`).
- **Dispatcher template:** CORS env, the API spawn env, and `:id` catalog routes.
- **Ports:** none fixed outside the hub, the gateways and the local scheduler (main gateway ADR 017).
