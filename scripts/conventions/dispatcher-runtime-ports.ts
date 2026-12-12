/**
 * Convention edits that go with storage migration 130 (runtime ports, main gateway ADR 017). They go
 * through the API, not the migration, so convention_changes records a classified before/after (storage
 * migrations README).
 *   dispatcher.ports.loopback_unique            -> runtime ports from whoever starts the process
 *   dispatcher.bind.loopback                    -> upstream URLs carry no port
 *   dispatcher.code.generic_with_project_config -> project.ts holds no ports
 *   dispatcher.registry.storage_service         -> spawn autoPort, no PORT in env
 *   dispatcher.registry.api_service             -> spawn autoPort, STORAGE_URL is storage's live address
 *   dispatcher.gateway.registration_migration   -> URLs without ports, autoPort on both spawns
 *
 * Usage: npx ts-node scripts/conventions/dispatcher-runtime-ports.ts --api http://127.0.0.1:<express port>
 * Safe to re-run: a convention already matching is skipped.
 */
const index = process.argv.indexOf('--api');
if (index === -1 || !process.argv[index + 1]) throw new Error('--api <Code Control express base URL> is required');
const API = `${process.argv[index + 1].replace(/\/+$/, '')}/api/data/conventions`;

type Convention = { id: string; key: string; title: string; statement: string; rationale: string; severity: string; check_config: Record<string, unknown> | null };

const REASON = 'Runtime ports: only the hub, the gateways and the local scheduler have fixed ports (main gateway ADR 017)';

const EDITS: Array<{ key: string; fields: Partial<Convention>; reason: string }> = [
  {
    key: 'dispatcher.ports.loopback_unique',
    fields: {
      title: 'No fixed ports: whoever starts a process picks the next free one',
      statement:
        'Only the hub (3000, 3001), the main gateway (3010), the express gateway (3114, 3115) and the local scheduler (3022) have fixed ports. The main gateway starts a project dispatcher and its dispatcher web on the next free loopback port (spawn autoPort, passed as PORT); the project dispatcher does the same for storage and the API. No repo, generated file, .env or Code Control record holds a project port: upstream and web URLs are http://127.0.0.1 with no port, and the starter fills in the live one.',
      rationale:
        'Assigned port blocks still collided with ports other tools took, and every change meant a delivery. The process that starts a worker knows which ports are free right now and is the only one that needs its address.',
    },
    reason: REASON,
  },
  {
    key: 'dispatcher.bind.loopback',
    fields: {
      statement:
        'The project dispatcher binds 127.0.0.1 (DISPATCHER_BIND_HOST), storage is spawned with STORAGE_BIND_HOST=127.0.0.1, every registry upstreamBaseUrl is http://127.0.0.1 (the runtime port is added when the worker starts), and the dispatcher web runs next dev/start -H 127.0.0.1 without -p, so PORT from the main gateway applies. Only the main gateway (:3010) listens on the LAN.',
    },
    reason: REASON,
  },
  {
    key: 'dispatcher.code.generic_with_project_config',
    fields: {
      statement:
        'Dispatcher and dispatcher-web code is the same in every project; project values (id, name, service ids, storage secret env name, repo names) live only in src/config/project.ts and the dispatcher.*.json files. No ports anywhere: they are picked at runtime. Fix bugs in the template, not per project.',
    },
    reason: REASON,
  },
  {
    key: 'dispatcher.registry.storage_service',
    fields: {
      statement:
        'dispatcher.services.json has {project}-storage with pathPrefix /api/storage, upstreamBaseUrl http://127.0.0.1, healthPath /api/storage/health (public), upstreamAuth inject-from-env header x-storage-secret env {PREFIX}_STORAGE_DISPATCHER_SECRET, and spawn npm run start with autoPort true and STORAGE_BIND_HOST (the dispatcher passes the picked PORT).',
    },
    reason: REASON,
  },
  {
    key: 'dispatcher.registry.api_service',
    fields: {
      statement:
        'dispatcher.services.json has {project}-api with pathPrefix /api/data, upstreamBaseUrl http://127.0.0.1, healthPath /api/health, dependsOn [{project}-storage], upstreamAuth none, and spawn npm run start with autoPort true. The dispatcher spawns it with the picked PORT, CANONICAL_DATA_ACCESS_MODE=direct, STORAGE_URL (storage\'s live address) and STORAGE_SECRET, and replaces it when storage restarted on another port.',
    },
    reason: REASON,
  },
  {
    key: 'dispatcher.gateway.registration_migration',
    fields: {
      statement:
        'The main gateway repo gets migrations/NNN_{project_snake}_gateway.sql inserting the registry_services row ({project}-dispatcher, upstream http://127.0.0.1, inject-from-env gate secret, spawn npm run dev with autoPort true) and the gateway_projects row (child base URL and dispatcher web URL http://127.0.0.1, dispatcher web spawn with autoPort true, admin and gate secret env names, storage service id), each with ON CONFLICT (id) DO UPDATE.',
    },
    reason: REASON,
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
    const changed = Object.entries(edit.fields).filter(([field, value]) => !same(current[field as keyof Convention], value));
    if (changed.length === 0) {
      console.log(`✅ ${edit.key} already up to date`);
      continue;
    }
    const response = await fetch(`${API}/${current.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...Object.fromEntries(changed), change_reason: edit.reason }),
    });
    if (!response.ok) throw new Error(`PATCH ${edit.key}: ${response.status} ${await response.text()}`);
    console.log(`✅ ${edit.key}: ${changed.map(([field]) => field).join(', ')}`);
  }
};

void main().catch((error: unknown) => {
  console.error('❌', error instanceof Error ? error.message : error);
  process.exit(1);
});

export {};
