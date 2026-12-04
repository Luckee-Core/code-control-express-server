import type { ConventionChange, ListConventionChangesFilter } from '../../../model/convention-change';
import type { CmConventionChange } from '../../../model/conventions-manager';
import { compareByKeys } from '../../../utils/sort/compare-by-keys';
import { getConventionsManagerCatalog } from '../catalog/get-conventions-manager-catalog';
import { listConventionsManagerRows } from '../list-conventions-manager-rows';
import { mapCmChange } from '../map/map-cm-change';
import { cmListCodeControlChangeRequests } from './cm-convention-change-requests';

const DEFAULT_LIMIT = 200;
const MAX_LIMIT = 1000;

/** Every ledger row from conventions-manager, mapped to code-control's shape (newest first). */
export const cmLoadAllConventionChanges = async (query: { convention_id?: string } = {}): Promise<ConventionChange[]> => {
  const [catalog, rows] = await Promise.all([
    getConventionsManagerCatalog(),
    listConventionsManagerRows<CmConventionChange>('convention-changes', query.convention_id ? { convention_id: query.convention_id } : {}),
  ]);
  return rows
    .map((row) => mapCmChange(row, catalog))
    .sort(compareByKeys((row) => [{ value: row.created_at, desc: true }, { value: row.id }]));
};

/**
 * listConventionChanges from conventions-manager: the applied ledger plus code-control's own change
 * requests in proposal form (proposed / rejected / superseded), like the old local ledger that held
 * both. Same filters, order (created_at DESC, id) and limit (default 200, max 1000) as code-control
 * storage. convention_id is sent as a query filter on the ledger; the rest are applied in memory.
 */
export const cmListConventionChanges = async (filter: ListConventionChangesFilter = {}): Promise<ConventionChange[]> => {
  const [ledger, requests] = await Promise.all([
    cmLoadAllConventionChanges({ convention_id: filter.convention_id }),
    cmListCodeControlChangeRequests(),
  ]);
  const rows = [...ledger, ...requests.filter((row) => !filter.convention_id || row.convention_id === filter.convention_id)].sort(
    compareByKeys((row) => [{ value: row.created_at, desc: true }, { value: row.id }]),
  );
  const ids = filter.ids && filter.ids.length > 0 ? new Set(filter.ids) : null;
  const sinceMs = filter.since ? Date.parse(filter.since) : null;
  const limit = Math.min(Math.max(Math.trunc(filter.limit ?? DEFAULT_LIMIT), 1), MAX_LIMIT);
  return rows
    .filter(
      (row) =>
        (!filter.convention_key || row.convention_key === filter.convention_key) &&
        (!filter.domain_key || row.domain_key === filter.domain_key) &&
        (!filter.role_key || row.role_keys.includes(filter.role_key)) &&
        (!filter.change_type || row.change_type === filter.change_type) &&
        (!filter.source_type || row.source_type === filter.source_type) &&
        (!filter.source_id || row.source_id === filter.source_id) &&
        (!ids || ids.has(row.id)) &&
        (!filter.status || row.status === filter.status) &&
        (sinceMs === null || Date.parse(row.created_at) >= sinceMs),
    )
    .slice(0, limit);
};
