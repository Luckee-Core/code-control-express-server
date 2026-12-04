import type { ConventionExample } from '../../model/convention-example';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmListConventionChildren } from '../../services/conventions-manager-client';

/**
 * Lists examples, optionally for one convention. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const listConventionExamples = async (
  client: CanonicalDataClient,
  conventionId: string | null = null,
): Promise<ConventionExample[]> =>
  isConventionsManagerSource()
    ? cmListConventionChildren('examples', conventionId)
    : invokeCanonicalDataOperation<ConventionExample[]>(client, 'listConventionExamples', [conventionId]);
