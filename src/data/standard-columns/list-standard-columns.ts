import type { StandardColumn } from '../../model/standard-column';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmListCatalogTable } from '../../services/conventions-manager-client';

/**
 * Lists the standard columns. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const listStandardColumns = async (client: CanonicalDataClient): Promise<StandardColumn[]> =>
  isConventionsManagerSource()
    ? cmListCatalogTable('standardColumns')
    : invokeCanonicalDataOperation<StandardColumn[]>(client, 'listStandardColumns', []);
