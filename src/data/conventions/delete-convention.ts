import type { ConventionChangeContext } from '../../model/convention-change';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, ConventionsReadOnlyError } from '../../services/conventions-manager-client';

/**
 * Deletes a convention (children cascade). Writes a convention_changes ledger row in the same storage transaction. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, rejects: conventions are edited in Conventions Manager (ADR 013).
 */
export const deleteConvention = async (
  client: CanonicalDataClient,
  id: string,
  change?: ConventionChangeContext,
): Promise<{ deleted: boolean }> =>
  isConventionsManagerSource()
    ? Promise.reject(new ConventionsReadOnlyError('deleteConvention'))
    : invokeCanonicalDataOperation<{ deleted: boolean }>(client, 'deleteConvention', [id, change ?? {}]);
