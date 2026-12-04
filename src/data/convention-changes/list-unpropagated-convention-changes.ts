import type { ConventionChange } from '../../model/convention-change';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmListUnpropagatedConventionChanges } from '../../services/conventions-manager-client';

/**
 * Applied (non-migration) changes with no propagation rows yet. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const listUnpropagatedConventionChanges = async (
  client: CanonicalDataClient,
  limit = 500,
): Promise<ConventionChange[]> =>
  isConventionsManagerSource()
    ? cmListUnpropagatedConventionChanges(client, limit)
    : invokeCanonicalDataOperation<ConventionChange[]>(client, 'listUnpropagatedConventionChanges', [limit]);
