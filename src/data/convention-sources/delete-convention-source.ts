import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, ConventionsReadOnlyError } from '../../services/conventions-manager-client';

/**
 * Deletes a convention source. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, rejects: conventions are edited in Conventions Manager (ADR 013).
 */
export const deleteConventionSource = async (
  client: CanonicalDataClient,
  id: string,
): Promise<{ deleted: boolean }> =>
  isConventionsManagerSource()
    ? Promise.reject(new ConventionsReadOnlyError('deleteConventionSource'))
    : invokeCanonicalDataOperation<{ deleted: boolean }>(client, 'deleteConventionSource', [id]);
