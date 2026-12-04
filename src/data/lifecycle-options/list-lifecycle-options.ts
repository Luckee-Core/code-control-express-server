import type { LifecycleOption } from '../../model/lifecycle-option';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmListCatalogTable } from '../../services/conventions-manager-client';

/**
 * Lists lifecycle options. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const listLifecycleOptions = async (client: CanonicalDataClient): Promise<LifecycleOption[]> =>
  isConventionsManagerSource()
    ? cmListCatalogTable('lifecycleOptions')
    : invokeCanonicalDataOperation<LifecycleOption[]>(client, 'listLifecycleOptions', []);
