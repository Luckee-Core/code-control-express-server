import type { ConventionSnapshotUse, CreateConventionSnapshotUseInput } from '../../model/convention-snapshot-use';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmCreateConventionSnapshotUse } from '../../services/conventions-manager-client';

/**
 * Records that a caller used a convention snapshot. (Storage Express `createConventionSnapshotUse`)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const createConventionSnapshotUse = async (
  client: CanonicalDataClient,
  input: CreateConventionSnapshotUseInput
): Promise<ConventionSnapshotUse> =>
  isConventionsManagerSource()
    ? cmCreateConventionSnapshotUse(input)
    : invokeCanonicalDataOperation<ConventionSnapshotUse>(client, 'createConventionSnapshotUse', [input]);
