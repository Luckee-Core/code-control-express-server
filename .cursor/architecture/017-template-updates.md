# 017 – Template updates

## Status

Accepted.

## Context

Code Control re-renders generated code only when a newer data-model version is approved (ADR 015), and `if_missing` files are written once. So a fix merged into a template repo (for example the express template's dispatcher worker-lifecycle files) never reaches projects that were already delivered. A template update brings one repo's generated code up to the template's current head without a new data-model version. It is run by hand, occasionally, and always ends in one reviewed PR per repo.

## Decision

```text
GET  /api/data/template-updates/preview?software_system_repo_id=   per kind: baseline/target commit, commits, files (A/M/D), findings, not handled
POST /api/data/template-updates { software_system_repo_id }        opens (or re-commits) the repo's template update PR; never merged here
```

- **Kinds:** every template-rendered kind the repo has merged: `model`, `crud`, `layout`, `list`, `detail`, `dashboard`, `dispatcher` (`TEMPLATE_UPDATE_KINDS`). `change` PRs are agent-written and have no template baseline.
- **Baseline** (`find-template-baselines`): per kind, the repo's latest merged delivery (highest data-model version, then most recently updated). Its proposal version and `template_sha` are the baseline. **Target:** the role's template repo default-branch head (`resolveTemplatePin`).
  - Unavailable (reported per kind, never guessed): no merged delivery at all (repo set up before Code Control delivered to it), a delivery recorded by import or written by a data model change, no `template_sha`, the role's template repo changed, hand-written CRUD (ADR 016), the delivery commit newer than the template head, or `CODEGEN_TEMPLATES_DIR` set (one local checkout cannot be compared with itself).
  - Same commit → up to date. Diverged history → compared anyway, with a note.
- **What it renders** (`render-kind-template-update`, engine `renderTemplateContents`): the baseline version is rendered twice with the same context (the repo's current paths, today's dispatcher plan): with the templates at the baseline commit and at the target. Every write and `if_missing` file is rendered as if the repo had none, so the two renders compare file by file. Only paths whose render changed are read from the repo:
  - new in the template, missing in the repo → **A**; already present and different → finding `edited`;
  - changed, repo still has the baseline render → **M**; repo lacks it → finding `deleted` (not re-added); otherwise finding `edited`;
  - no longer generated, repo still has the baseline render → **D**; edited → finding `removed_edited` (kept);
  - a repo file that already equals the target render is skipped.
  - "Still has the baseline render" ignores layout only (`normalizeCodeLayout`: whitespace, wrapping, trailing commas).
  - **Not handled (v1):** merge-mode entries (wiring) whose manifest entry or create template changed, and migrations (`migrations/*.sql`, never rewritten once applied). They are listed so they can be applied by hand.
- **Review before PR:** the preview lists A / M / D with diffs against main, the edited files with the template's baseline → target diff, and the not-handled entries. Open PR asks for confirmation.
- **PR:** one per repo for every kind, branch `code-control/template-update-<target sha7>` from the default branch, title `Template update <oldest baseline sha7> → <target sha7>`. The body has a per-kind table, the template commits in between (GitHub compare), the files, the edited-not-updated files and the not-applied entries. A second Open PR for the same target re-commits the branch and refreshes the body. Never auto-merged.
- **Recording the new baseline:** no new table and no new delivery row (`data_model_deliveries` is unique per proposal, repo and kind). The PR body ends with a marker, `<!-- code-control:template-update {template_repo, target_sha, deliveries:[{kind, delivery_id}]} -->`, listing the baseline delivery of each kind it updates. Every preview and Open PR first reads the repo's `code-control/template-update-*` PRs. For each merged one, it moves those deliveries' `template_sha` to the target (`sync-template-update-pull-requests`). It only moves forward: the delivery's commit must be an ancestor of the target (GitHub compare `ahead`), so a later re-delivery with newer templates is never rolled back, and repeating it is a no-op. A closed, unmerged PR records nothing. When nothing changes (every changed file already matches, or only edited files changed), Open PR moves the baselines right away (outcome `recorded`), as ADR 015 records "Nothing to change".
  - `template_sha` then means "the template commit this repo's generated code for the kind matches", which is what the web compares with the template heads to offer Re-render.

## Consequences

- The baseline is rendered with today's context (repo paths, dispatcher plan, conventions snapshot of the version). Where that context changed since delivery, files look edited and are left alone, never overwritten.
- Only the repo's default branch is compared; a file the template update would change that an open PR also changes may conflict on merge.
- Merge-mode wiring and migrations are reported, not applied. Several repos are updated one at a time (no "all repos" action yet).
- Finding merged PRs reads the repo's 100 most recently updated PRs; an older merged template update PR that was never seen is not recorded (open the preview after merging).
