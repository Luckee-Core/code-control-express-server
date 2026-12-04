import type { ConventionDomain } from '../../model/convention-domain';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmListCatalogTable } from '../../services/conventions-manager-client';

/**
 * Lists convention domains. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const listConventionDomains = async (client: CanonicalDataClient): Promise<ConventionDomain[]> =>
  isConventionsManagerSource()
    ? cmListCatalogTable('domains')
    : invokeCanonicalDataOperation<ConventionDomain[]>(client, 'listConventionDomains', []);
