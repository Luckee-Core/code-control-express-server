import type { ConventionSource } from '../../model/convention-source';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmListConventionChildren } from '../../services/conventions-manager-client';

/**
 * Lists sources, optionally for one convention. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const listConventionSources = async (
  client: CanonicalDataClient,
  conventionId: string | null = null,
): Promise<ConventionSource[]> =>
  isConventionsManagerSource()
    ? cmListConventionChildren('sources', conventionId)
    : invokeCanonicalDataOperation<ConventionSource[]>(client, 'listConventionSources', [conventionId]);
