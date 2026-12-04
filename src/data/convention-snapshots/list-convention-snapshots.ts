import type { ConventionSnapshotSummary, ListConventionSnapshotsFilter } from '../../model/convention-snapshot';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmListConventionSnapshots } from '../../services/conventions-manager-client';

/**
 * Lists convention snapshots (without text), newest first. (Storage Express `listConventionSnapshots`)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const listConventionSnapshots = async (
  client: CanonicalDataClient,
  filter: ListConventionSnapshotsFilter = {}
): Promise<ConventionSnapshotSummary[]> =>
  isConventionsManagerSource()
    ? cmListConventionSnapshots(filter)
    : invokeCanonicalDataOperation<ConventionSnapshotSummary[]>(client, 'listConventionSnapshots', [filter]);
