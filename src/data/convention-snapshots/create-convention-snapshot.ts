import type { ConventionSnapshot, CreateConventionSnapshotInput } from '../../model/convention-snapshot';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmCreateConventionSnapshot } from '../../services/conventions-manager-client';

/**
 * Saves a convention snapshot, or returns the existing one with the same content hash. (Storage Express `createConventionSnapshot`)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const createConventionSnapshot = async (
  client: CanonicalDataClient,
  input: CreateConventionSnapshotInput
): Promise<ConventionSnapshot> =>
  isConventionsManagerSource()
    ? cmCreateConventionSnapshot(input)
    : invokeCanonicalDataOperation<ConventionSnapshot>(client, 'createConventionSnapshot', [input]);
