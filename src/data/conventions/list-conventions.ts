import type { Convention, ListConventionsFilter } from '../../model/convention';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmListConventions } from '../../services/conventions-manager-client';

/**
 * Lists conventions with optional filters. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const listConventions = async (
  client: CanonicalDataClient,
  filter: ListConventionsFilter = {},
): Promise<Convention[]> =>
  isConventionsManagerSource()
    ? cmListConventions(filter)
    : invokeCanonicalDataOperation<Convention[]>(client, 'listConventions', [filter]);
