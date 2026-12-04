import type { ColumnType } from '../../model/column-type';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmListCatalogTable } from '../../services/conventions-manager-client';

/**
 * Lists the column type vocabulary. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const listColumnTypes = async (client: CanonicalDataClient): Promise<ColumnType[]> =>
  isConventionsManagerSource()
    ? cmListCatalogTable('columnTypes')
    : invokeCanonicalDataOperation<ColumnType[]>(client, 'listColumnTypes', []);
