import { listPropagatedConventionChangeIds } from '../../../data/convention-change-propagations/list-propagated-convention-change-ids';
import type { ConventionChange } from '../../../model/convention-change';
import type { CanonicalDataClient } from '../../canonical-data-client';
import { compareByKeys } from '../../../utils/sort/compare-by-keys';
import { cmLoadAllConventionChanges } from './cm-list-convention-changes';

/**
 * listUnpropagatedConventionChanges with the ledger in conventions-manager and the propagation rows
 * still in code-control storage: non-migration changes with no propagation row, oldest first, capped
 * at `limit` (1–1000). The import kept change ids, so existing propagation rows still match.
 */
export const cmListUnpropagatedConventionChanges = async (client: CanonicalDataClient, limit = 500): Promise<ConventionChange[]> => {
  const [changes, propagatedIds] = await Promise.all([cmLoadAllConventionChanges(), listPropagatedConventionChangeIds(client)]);
  const propagated = new Set(propagatedIds);
  return changes
    .filter((row) => row.source_type !== 'migration' && !propagated.has(row.id))
    .sort(compareByKeys((row) => [{ value: row.created_at }, { value: row.id }]))
    .slice(0, Math.min(Math.max(Math.trunc(limit), 1), 1000));
};
