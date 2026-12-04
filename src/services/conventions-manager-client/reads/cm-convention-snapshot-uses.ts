import type {
  ConventionSnapshotUse,
  CreateConventionSnapshotUseInput,
  ListConventionSnapshotUsesFilter,
} from '../../../model/convention-snapshot-use';
import type { CmConventionSnapshotFetch } from '../../../model/conventions-manager';
import { compareByKeys } from '../../../utils/sort/compare-by-keys';
import { createConventionsManagerRow } from '../create-conventions-manager-row';
import { listConventionsManagerRows } from '../list-conventions-manager-rows';
import { formatSnapshotConsumerExternalId, mapCmSnapshotFetch } from '../map/map-cm-snapshot-fetch';

/** The consumer_app code-control records on every snapshot fetch it makes or brokers. */
const CONSUMER_APP = 'code-control';

/**
 * createConventionSnapshotUse as a conventions-manager snapshot fetch (consumer_app code-control,
 * consumer_record_external_id `consumer_type:consumer_id`). software_system_id has no column there.
 */
export const cmCreateConventionSnapshotUse = async (input: CreateConventionSnapshotUseInput): Promise<ConventionSnapshotUse> =>
  mapCmSnapshotFetch(
    await createConventionsManagerRow<CmConventionSnapshotFetch>('convention-snapshot-fetches', {
      convention_snapshot_id: input.snapshot_id,
      consumer_app: CONSUMER_APP,
      consumer_record_external_id: formatSnapshotConsumerExternalId(input.consumer_type, input.consumer_id),
      fetched_at: new Date().toISOString(),
    }),
  );

/** listConventionSnapshotUses from conventions-manager's snapshot fetches: same filters, newest first. */
export const cmListConventionSnapshotUses = async (filter: ListConventionSnapshotUsesFilter = {}): Promise<ConventionSnapshotUse[]> => {
  const rows = await listConventionsManagerRows<CmConventionSnapshotFetch>(
    'convention-snapshot-fetches',
    filter.snapshot_id ? { convention_snapshot_id: filter.snapshot_id } : {},
  );
  return rows
    .map(mapCmSnapshotFetch)
    .filter((row) => (!filter.consumer_type || row.consumer_type === filter.consumer_type) && (!filter.consumer_id || row.consumer_id === filter.consumer_id))
    .sort(compareByKeys((row) => [{ value: row.created_at, desc: true }, { value: row.id }]));
};
