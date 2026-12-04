import type {
  ConventionSnapshot,
  ConventionSnapshotSummary,
  CreateConventionSnapshotInput,
  ListConventionSnapshotsFilter,
} from '../../../model/convention-snapshot';
import type { CmConventionSnapshot, CmConventionSnapshotFetch } from '../../../model/conventions-manager';
import { compareByKeys } from '../../../utils/sort/compare-by-keys';
import { getConventionsManagerCatalog } from '../catalog/get-conventions-manager-catalog';
import { createConventionsManagerRow } from '../create-conventions-manager-row';
import { listConventionsManagerRows } from '../list-conventions-manager-rows';
import { mapCmSnapshot } from '../map/map-cm-snapshot';

const newestFirst = compareByKeys((row: { created_at: string; id: string }) => [{ value: row.created_at, desc: true }, { value: row.id }]);

/** All snapshots from conventions-manager, mapped (no `:id` route through the gateway, so lookups list and filter). */
const loadSnapshots = async (): Promise<ConventionSnapshot[]> => {
  const [catalog, rows] = await Promise.all([getConventionsManagerCatalog(), listConventionsManagerRows<CmConventionSnapshot>('convention-snapshots')]);
  return rows.map((row) => mapCmSnapshot(row, catalog));
};

/** getConventionSnapshotByHash from conventions-manager; null when no snapshot has that content hash. */
export const cmGetConventionSnapshotByHash = async (contentHash: string): Promise<ConventionSnapshot | null> =>
  (await loadSnapshots()).find((row) => row.content_hash === contentHash) ?? null;

/** getConventionSnapshotById from conventions-manager (imported snapshots kept their ids); null when missing. */
export const cmGetConventionSnapshotById = async (id: string): Promise<ConventionSnapshot | null> =>
  (await loadSnapshots()).find((row) => row.id === id) ?? null;

/**
 * listConventionSnapshots from conventions-manager: summaries (no text) with use_count from
 * convention_snapshot_fetches, filtered by domain_key / role_key, newest first.
 */
export const cmListConventionSnapshots = async (filter: ListConventionSnapshotsFilter = {}): Promise<ConventionSnapshotSummary[]> => {
  const [snapshots, fetches] = await Promise.all([loadSnapshots(), listConventionsManagerRows<CmConventionSnapshotFetch>('convention-snapshot-fetches')]);
  const useCounts = new Map<string, number>();
  for (const fetch of fetches) useCounts.set(fetch.convention_snapshot_id, (useCounts.get(fetch.convention_snapshot_id) ?? 0) + 1);
  return snapshots
    .filter((row) => (!filter.domain_key || row.domain_key === filter.domain_key) && (!filter.role_key || row.role_key === filter.role_key))
    .sort(newestFirst)
    .map(({ text: _text, ...summary }) => ({ ...summary, use_count: useCounts.get(summary.id) ?? 0 }));
};

/**
 * createConventionSnapshot in conventions-manager: domain and role keys become ids, text becomes content.
 * Callers check getConventionSnapshotByHash first, as with local storage.
 */
export const cmCreateConventionSnapshot = async (input: CreateConventionSnapshotInput): Promise<ConventionSnapshot> => {
  const catalog = await getConventionsManagerCatalog();
  const domainId = catalog.domainIdByKey.get(input.domain_key);
  const roleId = catalog.roleIdByKey.get(input.role_key);
  if (!domainId) throw new Error(`Unknown convention domain: ${input.domain_key}`);
  if (!roleId) throw new Error(`Unknown codebase role: ${input.role_key}`);
  const row = await createConventionsManagerRow<CmConventionSnapshot>('convention-snapshots', {
    convention_domain_id: domainId,
    codebase_role_id: roleId,
    content: input.text,
    content_hash: input.content_hash,
    convention_keys: input.convention_keys,
    convention_count: input.convention_count,
    format_version: input.format_version,
  });
  return mapCmSnapshot(row, catalog);
};
