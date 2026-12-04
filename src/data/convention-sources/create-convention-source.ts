import type { ConventionSource, CreateConventionSourceInput } from '../../model/convention-source';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, ConventionsReadOnlyError } from '../../services/conventions-manager-client';

/**
 * Creates a convention source. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, rejects: conventions are edited in Conventions Manager (ADR 013).
 */
export const createConventionSource = async (
  client: CanonicalDataClient,
  input: CreateConventionSourceInput,
): Promise<ConventionSource> =>
  isConventionsManagerSource()
    ? Promise.reject(new ConventionsReadOnlyError('createConventionSource'))
    : invokeCanonicalDataOperation<ConventionSource>(client, 'createConventionSource', [input]);
