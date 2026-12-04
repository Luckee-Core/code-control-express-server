import type { ConventionTopic } from '../../model/convention-topic';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmListCatalogTable } from '../../services/conventions-manager-client';

/**
 * Lists convention topics. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const listConventionTopics = async (client: CanonicalDataClient): Promise<ConventionTopic[]> =>
  isConventionsManagerSource()
    ? cmListCatalogTable('topics')
    : invokeCanonicalDataOperation<ConventionTopic[]>(client, 'listConventionTopics', []);
