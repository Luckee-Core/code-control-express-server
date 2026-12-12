# 015 – Generated code updates (API and page tabs)

## Status

Accepted.

## Context

The API, Layout, List pages, Detail pages and Dashboard tabs generate code deterministically from the approved data model and the template repos. When a newer version is approved after a repo merged an older one, that code has to follow: new tables get files and wiring, regenerated files change, and tables or columns that are gone must lose their files and their wiring. Re-running Deliver used to re-render only what the new version generates, so files of removed tables stayed, merge wiring was never taken out, and nothing showed the change before a PR opened. No AI is needed: the files are rendered by code.

## Decision

```text
GET  /api/data/data-model-deliveries?proposal_id=&kind=     targets[].update_from { proposal_id, version } | null
GET  /api/data/data-model-deliveries/preview?…&role=        update { from/to version, added/removed tables } + files with previous_content
POST /api/data/data-model-deliveries { proposal_id, kind, roles }   opens the update PR (never auto-merged)
```

- **Updatable kinds:** `crud`, `layout`, `list`, `detail`, `dashboard` (`isUpdatableKind`). Model changes go through Changes (ADR 014); the dispatcher is not updated.
- **Baseline** (`find-kind-baseline`): per repo and kind, the newest older version whose delivery of that kind is merged. Its proposal content and vocabulary are rendered alongside the new version.
- **What an update renders** (`render-update-files`, engine `renderWithTemplates({ baseline })`):
  - every file the new version generates (as Deliver does), then only those that differ from the default branch are kept;
  - **delete**: a path the baseline generates (write / if_missing files, per-table merge files) that the new version does not, and that exists on main;
  - **unwire** (`apply-unmerge`): for merge files with `scope: tables`, each removed table's rendered lines, imports and list items are taken out (lines a kept table also renders stay); text not where the step put it is left with a warning;
  - **if_missing files** the repo still has exactly as the baseline renders them are regenerated when the new version renders them differently; edited ones get a warning and stay.
- **Review before PR:** the preview lists only changed files (A / M / D) with diffs against main and the findings. Open PR asks for confirmation. An update PR is never auto-merged. An update that changes nothing is recorded as merged with a note ("Nothing to change"), so later tabs' prerequisites pass.
- **PR:** branch as for Deliver; title `<Tab> update vX → vY (+n tables, -m tables)`; the body starts with the update summary.
- **Data access belongs to the API tab:** a merged data model change records only `model` (ADR 014). The API tab then offers v(N) as an update, which also generates CRUD for new tables. Exception: repos with hand-written (imported) CRUD are `managed_by: 'change'` and never updated here (ADR 016).
- **Gateway exposure:** the generated API routes (`GET`/`POST /api/data/{folder}`, `GET`/`PATCH`/`DELETE /api/data/{folder}/:id`, `codegen/crud-route-endpoints.ts`) are catalog rows for `{project}-api`.
  - A project's Dispatcher delivery seeds them for every table, next to the storage trio.
  - The storage repo's API update adds `migrations/NNN_expose_api_routes_vN.sql` (`build-route-exposure`, `render-route-exposure-migration`) when tables were added or removed and the project has a dispatcher (`dispatcher_delivered_at` set): new rows `ON CONFLICT (project_id, method, path) DO UPDATE SET enabled = true`, removed tables' rows `enabled = false`, never deleted. The update summary, PR body and preview bar count the routes exposed and disabled.
  - The project id is `dispatcherProjectId(system name)`, shared with the dispatcher plan.

## Consequences

- Template changes since the baseline make untouched if_missing files look edited (warning only), because the baseline is rendered with today's templates.
- Removing a merge entry's once-only steps (`insert_before_line_containing`, `replace`) is not attempted.
- Build all still runs Deliver; on a version that is an update it opens the PRs without merging them.
