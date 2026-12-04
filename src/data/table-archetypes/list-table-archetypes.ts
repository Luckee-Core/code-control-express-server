import type { TableArchetype } from '../../model/table-archetype';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmListCatalogTable } from '../../services/conventions-manager-client';

/**
 * Lists table archetypes. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const listTableArchetypes = async (client: CanonicalDataClient): Promise<TableArchetype[]> =>
  isConventionsManagerSource()
    ? cmListCatalogTable('tableArchetypes')
    : invokeCanonicalDataOperation<TableArchetype[]>(client, 'listTableArchetypes', []);
