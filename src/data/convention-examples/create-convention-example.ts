import type { ConventionChangeContext } from '../../model/convention-change';
import type { ConventionExample, CreateConventionExampleInput } from '../../model/convention-example';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, ConventionsReadOnlyError } from '../../services/conventions-manager-client';

/**
 * Creates a convention example. Writes a convention_changes ledger row in the same storage transaction. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, rejects: conventions are edited in Conventions Manager (ADR 013).
 */
export const createConventionExample = async (
  client: CanonicalDataClient,
  input: CreateConventionExampleInput,
  change?: ConventionChangeContext,
): Promise<ConventionExample> =>
  isConventionsManagerSource()
    ? Promise.reject(new ConventionsReadOnlyError('createConventionExample'))
    : invokeCanonicalDataOperation<ConventionExample>(client, 'createConventionExample', [input, change ?? {}]);
