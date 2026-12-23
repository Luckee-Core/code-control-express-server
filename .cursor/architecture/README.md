# Architecture Documentation

ADRs for the **Code Control Express Server**.

> ADR 008 (API docs catalog) is inherited from the Express starter template and is **not implemented** in this slim product. Ignore it unless you add `/api-docs.json`.

## ADR index

1. [001 – File & service organization](./001-file-and-service-organization.md) — `src/data/{table}/` CRUD only; `src/services/{feature}/` for HTTP and business logic. **No `src/domains/`.**
2. [002 – Router factory & handler pattern](./002-router-factory-and-handler-pattern.md) — Thin routers, handlers, `processX()`.
3. [003 – Data layer CRUD boundaries](./003-data-layer-crud-boundaries.md) — One table folder, one function per file.
4. [004 – Managed clients & startup init](./004-managed-clients-and-startup-init.md) — Startup init, accessors.
5. [005 – Edge functions & Railway boundaries](./005-edge-functions-railway-only.md) — Edge → Railway only.
6. [006 – Logging & error response standards](./006-logging-and-error-response-standards.md) — Emoji logging, response shape.
7. [007 – Starter template layout](./007-starter-template-layout.md) — Shipped `src/services/` tree.
8. [008 – API docs catalog](./008-api-docs-catalog.md) — `GET /api-docs.json`, `GET /docs`, hand-maintained REST catalog.
9. [009 – Storage / API split](./009-storage-api-split.md) — CRUD via `code-generator-storage-server`; no Postgres in this repo.
10. [010 – Hybrid CRM via My Ops Tracker](./010-hybrid-crm-ops-tracker.md) — customers/projects read from My Ops Tracker through the gateway.
11. [011 – Ticket builds](./011-ticket-builds.md) — ops ticket → reviewed contract-first plan → one Cursor agent and PR per repo; ops write-back.
12. [012 – Build all](./012-system-build-runs.md) — deliver an approved data model through every tab in order, squash-merging each PR; pause, continue, cancel.
13. [013 – Ticket build code plans](./013-ticket-build-code-plans.md) — exhaustive versioned code plan (create and revise prompts, one AI table trio each) → agents that compare the plan with the code and implement it; supersedes the plan step of 011.
14. [014 – Data model changes](./014-data-model-changes.md) — delivered version vs approved version → change set, deterministic migration and patched models, impact scan, one reviewed agent PR per repo.
15. [015 – Generated code updates](./015-generated-code-updates.md) — API and page tabs on a newer version: baseline per repo and tab, render only what changes (deletes and unwiring for removed tables), diff review, confirmed PR, never auto-merged.
16. [016 – Hand-written CRUD lineage](./016-hand-written-crud-lineage.md) — imported repos keep their CRUD (API tab managed by Data model changes), change agent edit/fix AI trios, JSONB only in AI ledger tables.
18. [018 – Create codebase from a status update](./018-create-codebase-from-update.md) — Status Update Manager's "Create codebase": customer → project → project type (AI suggests, one trio each) → software system, preset repos under Luckee-Core, data-model draft; idempotent run that resumes on retry.

## How to use

1. Open the ADR for your feature.
2. Follow the patterns exactly.
3. Add ADRs when decisions change and update this index.

## OSS governance

Pre-release and security review: [mentorai-server `data/open-source/`](https://github.com/Luckee-Core/mentorai-server/blob/main/data/open-source/README.md).

Product docs: [docs/oss/README.md](../../docs/oss/README.md).
