import type { ConventionChangeContext } from '../../model/convention-change';
import type { Convention, CreateConventionInput } from '../../model/convention';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, ConventionsReadOnlyError } from '../../services/conventions-manager-client';

/**
 * Creates a convention. Writes a convention_changes ledger row in the same storage transaction. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, rejects: conventions are edited in Conventions Manager (ADR 013).
 */
export const createConvention = async (
  client: CanonicalDataClient,
  input: CreateConventionInput,
  change?: ConventionChangeContext,
): Promise<Convention> =>
  isConventionsManagerSource()
    ? Promise.reject(new ConventionsReadOnlyError('createConvention'))
    : invokeCanonicalDataOperation<Convention>(client, 'createConvention', [input, change ?? {}]);
