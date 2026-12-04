import type { ConventionChangeContext } from '../../model/convention-change';
import type { Convention, UpdateConventionInput } from '../../model/convention';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, ConventionsReadOnlyError } from '../../services/conventions-manager-client';

/**
 * Updates a convention. Writes a convention_changes ledger row in the same storage transaction. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, rejects: conventions are edited in Conventions Manager (ADR 013).
 */
export const updateConvention = async (
  client: CanonicalDataClient,
  id: string,
  input: UpdateConventionInput,
  change?: ConventionChangeContext,
): Promise<Convention> =>
  isConventionsManagerSource()
    ? Promise.reject(new ConventionsReadOnlyError('updateConvention'))
    : invokeCanonicalDataOperation<Convention>(client, 'updateConvention', [id, input, change ?? {}]);
