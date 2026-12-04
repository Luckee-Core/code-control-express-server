import type { ConventionRole } from '../../model/convention-role';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmListConventionChildren } from '../../services/conventions-manager-client';

/**
 * Lists convention ↔ role links, optionally for one convention. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const listConventionRoles = async (
  client: CanonicalDataClient,
  conventionId: string | null = null,
): Promise<ConventionRole[]> =>
  isConventionsManagerSource()
    ? cmListConventionChildren('roles', conventionId)
    : invokeCanonicalDataOperation<ConventionRole[]>(client, 'listConventionRoles', [conventionId]);
