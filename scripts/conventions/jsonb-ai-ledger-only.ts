/**
 * Convention edits that go with storage migration 129 (express ADR 016). They go through the API, not
 * the migration, so convention_changes records a classified before/after (storage migrations README).
 *   dm.col.jsonb_limited                 -> JSONB only in ai_ledger tables, severity never, rule jsonb_ai_ledger_only
 *   dispatcher.catalog.seed_storage_paths -> storage trio plus one row per generated API route
 *
 * Usage: npx ts-node scripts/conventions/jsonb-ai-ledger-only.ts --api http://127.0.0.1:<express port>
 * Safe to re-run: a convention already matching is skipped.
 */
const index = process.argv.indexOf('--api');
if (index === -1 || !process.argv[index + 1]) throw new Error('--api <Code Control express base URL> is required');
const API = `${process.argv[index + 1].replace(/\/+$/, '')}/api/data/conventions`;

type Convention = { id: string; key: string; title: string; statement: string; rationale: string; severity: string; check_config: Record<string, unknown> | null };

const EDITS: Array<{ key: string; fields: Partial<Convention>; reason: string }> = [
  {
    key: 'dm.col.jsonb_limited',
    fields: {
      title: 'JSONB only in AI ledger tables',
      statement:
        'Use JSONB only in ai_ledger tables: a request\'s output_schema and a response\'s parsed output, stored and read whole. Every other table uses typed columns, enums and child tables, including settings and imported records.',
      rationale: 'JSONB fields cannot be indexed or constrained like columns and hide the schema from generators and readers.',
      severity: 'never',
      check_config: { rule: 'jsonb_ai_ledger_only' },
    },
    reason: 'JSONB allowed in AI ledgers only (decision 2026-12-06, express ADR 016)',
  },
  {
    key: 'dispatcher.catalog.seed_storage_paths',
    fields: {
      title: 'Seed the storage trio and the API routes',
      statement:
        'The dispatcher delivery adds a storage migration seeding GET /api/storage/health, GET /api/storage/meta and POST /api/storage/v1/invoke for {project}-storage, plus list, create, get, update and delete under /api/data/{table} for {project}-api for every table. Later API updates (storage) and, for hand-written repos, Data model change PRs add a migration that exposes new tables\' routes and disables removed ones.',
      rationale: 'Gateway-mode express reaches storage through /{project}/api/storage/v1/invoke and clients reach the API through /{project}/api/data/...; without these rows every call 404s.',
    },
    reason: 'New API routes reach the gateway automatically (express ADR 015 Gateway exposure)',
  },
];

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const main = async (): Promise<void> => {
  const listed = await fetch(API);
  if (!listed.ok) throw new Error(`GET ${API}: ${listed.status} ${await listed.text()}`);
  const conventions = ((await listed.json()) as { data: Convention[] }).data;
  for (const edit of EDITS) {
    const current = conventions.find((convention) => convention.key === edit.key);
    if (!current) {
      console.warn(`⚠️ ${edit.key} not found; skipped`);
      continue;
    }
    const changed = Object.fromEntries(
      Object.entries(edit.fields).filter(([field, value]) => !same(current[field as keyof Convention], value)),
    );
    if (Object.keys(changed).length === 0) {
      console.log(`✓ ${edit.key} already up to date`);
      continue;
    }
    const response = await fetch(`${API}/${current.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...changed, change_reason: edit.reason }),
    });
    if (!response.ok) throw new Error(`PATCH ${edit.key}: ${response.status} ${await response.text()}`);
    console.log(`✅ ${edit.key}: ${Object.keys(changed).join(', ')}`);
  }
};

main().catch((error: unknown) => {
  console.error('❌', error instanceof Error ? error.message : error);
  process.exit(1);
});
