import type { ConventionChange, ListConventionChangesFilter } from '../../model/convention-change';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmListConventionChanges } from '../../services/conventions-manager-client';

/**
 * Lists convention ledger rows, newest first. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const listConventionChanges = async (
  client: CanonicalDataClient,
  filter: ListConventionChangesFilter = {},
): Promise<ConventionChange[]> =>
  isConventionsManagerSource()
    ? cmListConventionChanges(filter)
    : invokeCanonicalDataOperation<ConventionChange[]>(client, 'listConventionChanges', [filter]);
