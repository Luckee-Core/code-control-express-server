import type { ConventionSnapshotUse, ListConventionSnapshotUsesFilter } from '../../model/convention-snapshot-use';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmListConventionSnapshotUses } from '../../services/conventions-manager-client';

/**
 * Lists convention snapshot uses, newest first. (Storage Express `listConventionSnapshotUses`)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const listConventionSnapshotUses = async (
  client: CanonicalDataClient,
  filter: ListConventionSnapshotUsesFilter = {}
): Promise<ConventionSnapshotUse[]> =>
  isConventionsManagerSource()
    ? cmListConventionSnapshotUses(filter)
    : invokeCanonicalDataOperation<ConventionSnapshotUse[]>(client, 'listConventionSnapshotUses', [filter]);
