import type { ConventionSnapshot } from '../../model/convention-snapshot';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmGetConventionSnapshotByHash } from '../../services/conventions-manager-client';

/**
 * Returns one convention snapshot by content hash, or null. (Storage Express `getConventionSnapshotByHash`)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const getConventionSnapshotByHash = async (
  client: CanonicalDataClient,
  contentHash: string
): Promise<ConventionSnapshot | null> =>
  isConventionsManagerSource()
    ? cmGetConventionSnapshotByHash(contentHash)
    : invokeCanonicalDataOperation<ConventionSnapshot | null>(client, 'getConventionSnapshotByHash', [contentHash]);
