# 018 – Create codebase from a status update

## Status

Accepted (2026-12-23). Storage migration 131, storage ADR 027. Caller: Status Update Manager action "Create codebase" (SUM storage migration 017, SUM express ADR 016).

## Context

"start a new standard codebase for WomenHeart called expo inventory: tracks booth inventory, shipments and who checked items out" should end as: customer WomenHeart (existing) → software system "Expo Inventory" (new) → project type `standard` → its GitHub repos created from the templates under `Luckee-Core` → a data-model draft written from those words, waiting for approval. Nothing is built or delivered. Rules: the AI only **suggests** (it reads the text and lists of what exists, and answers with its best choice); deterministic code **executes**; each prompt has its own request / response / exchange tables; this flow has its own code (the reference is my-ops-tracker express ADRs 053–055, read but not shared).

## Decision

`POST /api/data/create-codebase-runs/from-update`, body `{ source, externalKey, text, sentAt?, timeZone? }` (the body SUM sends every target). Service `src/services/create-codebase-runs/`.

### Stages (`run-create-codebase.ts`)

1. **Customer** (`customer-stage/`, model key `create_codebase_customer`). Input: the text and every My Ops Tracker customer that is not `inactive`, drafts included (storage invoke `listCustomers` through the main gateway, ADR 010). Output `{ decision: existing|new|none, customerId, newCustomerName, reason }`. Code: `existing` → that customer (the id must be one shown); `new` (only when the text explicitly asks) → a customer with the same name ignoring case, punctuation and spacing is reused, else a **draft** customer is created in My Ops Tracker (invoke `createCustomer` with `review_status: 'draft'`, `status: 'pending_review'`, `user_id: null`, as ops ADRs 054/055 do); `none` → the run ends `needs_customer` (software systems require `customer_id`), nothing else is created.
2. **Project** (`project-stage/`, `create_codebase_project`). Input: the text, the customer's name and its software systems. Output `{ decision: existing|new, softwareSystemId, name, description, reason }`. Code: an existing system, or a new name equal to one of them → the run ends `already_exists` with that system's id; nothing is created. Otherwise the cleaned name and description.
3. **Project type** (`project-type-stage/`, `create_codebase_project_type`). Input: the text and each active setup preset except `none` (key, name, description). Output `{ presetKey, reason }`. Supabase only when the text says so; an unknown key or a failed call falls back to `standard`.
4. **Create project**: `createSoftwareSystem({ customer_id, name, description, setup_preset_key })`.
5. **Apply preset**: `processApplySetupPreset({ projectId, presetKey, owner: 'Luckee-Core' })` (`CREATE_CODEBASE_GITHUB_OWNER` overrides; it must be in `GITHUB_ALLOWED_OWNERS`). One run repo row per role. A role that fails or has no template does not stop the run; the run ends `completed_with_errors`.
6. **Data model**: `processCreateDataModelProposal({ softwareSystemId, contextText: text })`. Generation continues in the background (as from the UI); the person approves the draft in Code Control. The flow stops here.

Each prompt runs through `run-codebase-prompt.ts` → `generateStructuredCompletion` (`services/ai`, provider kept behind it) and is recorded in its own trio (`create_codebase_{customer,project,project_type}_ai_*`). Parsers never trust the model: ids must be ones shown, names are trimmed and capped.

### Run, idempotency, resume

- One `create_codebase_runs` row per `(source, external_key)`; a stage row per stage (`pending|running|completed|skipped|failed`, note, error) and a repo row per role.
- Every id a stage creates (customer, software system, proposal) is saved on the run before the next stage, so a resumed run reuses it: no AI call for a stage whose result is saved, `processApplySetupPreset` skips roles that already have a repo.
- A repeat of a known key returns that run. It **resumes** a run that ended `failed` or `needs_customer`, or that is `running` with no job in this process (cut off by a restart). That makes SUM's Retry safe and useful.

### Sync vs async

A run makes three AI calls and up to five GitHub "generate from template" calls. SUM gives each target 110s and the gateways 120s, and SUM's submission waits for its sends. The handler starts the run in the background and waits at most `CREATE_CODEBASE_SYNC_WAIT_MS` (default 25s, max 90s) for it to end:

| Run | HTTP | `success` |
|---|---|---|
| ended `completed` / `completed_with_errors` | 201 (new key) / 200 (repeat) | true |
| `already_exists` | 200 | true |
| still `running` | 202 | true; `message` says it continues in the background and names the run; follow with `GET /:id` |
| `needs_customer` | 422 | false |
| `failed` | 502 | false |

Invalid body 400; AI or CRM gateway not configured 503 (no run is created).

### Response body

`data`: `{ runId, status, customer: { id, name, created }, project: { id, name, created, existing }, preset, repos: [{ role, name, url, status, error }], proposalId, message, error, stages: [{ stage, status, note, error }] }`. `message` is a one-line summary, e.g. `Created "Expo Inventory" for WomenHeart as standard with 5 GitHub repos; the data model draft is being written: review and approve it in Code Control.` (The software system page has no id in its URL, so only the id is returned.)

### Other routes

- `GET /api/data/create-codebase-runs/:id`: the same body (poll a 202).
- `GET /api/data/create-codebase-runs/:id/ai-calls`: the three trios' calls, tagged `kind`, oldest first.
- `GET /api/data/create-codebase-runs/:id/ai-calls/:kind/:exchangeId`: one call with prompt and response.

The POST and `GET /:id` are gate rows on the code-control dispatcher (storage migration 131), flagged `express_gateway_exposed`.

## Consequences

- Apply storage migration 131 and restart storage before deploying; refresh the main gateway's code-control catalog.
- **Reaching it from SUM**: SUM calls `{EXPRESS_GATEWAY_URL}/code-control/api/data/create-codebase-runs/from-update` (express gateway :3115). That works only once (1) the code-control project dispatcher serves `GET /api/dispatcher/express-catalog` with the rows flagged `express_gateway_exposed` (as the my-ops-tracker dispatcher does; storage 131 adds the column and flags the two rows), and (2) the express gateway's `.env` has `EXPRESS_GATEWAY_UPSTREAM_CODE_CONTROL_DISPATCHER` and `EXPRESS_GATEWAY_UPSTREAM_GATE_SECRET_CODE_CONTROL_DISPATCHER` (= main gateway `CODE_CONTROL_DISPATCHER_GATE_SECRET`). Until then the gateway answers 404 and SUM stores the request as failed.
- Pure checks: `npx ts-node scripts/verify-create-codebase-stages.ts`.
