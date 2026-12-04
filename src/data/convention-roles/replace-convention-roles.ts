import type { ConventionChangeContext } from '../../model/convention-change';
import type { ConventionRole } from '../../model/convention-role';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, ConventionsReadOnlyError } from '../../services/conventions-manager-client';

/**
 * Replaces the roles linked to a convention. Writes a convention_changes ledger row in the same storage transaction. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, rejects: conventions are edited in Conventions Manager (ADR 013).
 */
export const replaceConventionRoles = async (
  client: CanonicalDataClient,
  conventionId: string,
  roleKeys: string[],
  change?: ConventionChangeContext,
): Promise<ConventionRole[]> =>
  isConventionsManagerSource()
    ? Promise.reject(new ConventionsReadOnlyError('replaceConventionRoles'))
    : invokeCanonicalDataOperation<ConventionRole[]>(client, 'replaceConventionRoles', [conventionId, roleKeys, change ?? {}]);
