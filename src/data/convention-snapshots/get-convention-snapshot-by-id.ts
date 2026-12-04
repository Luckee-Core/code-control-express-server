import type { ConventionSnapshot } from '../../model/convention-snapshot';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmGetConventionSnapshotById } from '../../services/conventions-manager-client';

/**
 * Returns one convention snapshot by id, or null. (Storage Express `getConventionSnapshotById`)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const getConventionSnapshotById = async (
  client: CanonicalDataClient,
  id: string
): Promise<ConventionSnapshot | null> =>
  isConventionsManagerSource()
    ? cmGetConventionSnapshotById(id)
    : invokeCanonicalDataOperation<ConventionSnapshot | null>(client, 'getConventionSnapshotById', [id]);
