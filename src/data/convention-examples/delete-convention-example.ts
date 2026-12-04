import type { ConventionChangeContext } from '../../model/convention-change';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, ConventionsReadOnlyError } from '../../services/conventions-manager-client';

/**
 * Deletes a convention example. Writes a convention_changes ledger row in the same storage transaction. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, rejects: conventions are edited in Conventions Manager (ADR 013).
 */
export const deleteConventionExample = async (
  client: CanonicalDataClient,
  id: string,
  change?: ConventionChangeContext,
): Promise<{ deleted: boolean }> =>
  isConventionsManagerSource()
    ? Promise.reject(new ConventionsReadOnlyError('deleteConventionExample'))
    : invokeCanonicalDataOperation<{ deleted: boolean }>(client, 'deleteConventionExample', [id, change ?? {}]);
