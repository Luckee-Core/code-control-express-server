import type { ConventionSnapshotUse } from '../../../model/convention-snapshot-use';
import type { CmConventionSnapshotFetch } from '../../../model/conventions-manager';

/**
 * `consumer_type:consumer_id`, the consumer_record_external_id format the import used for
 * code-control's snapshot uses. Snapshot fetches have no software_system_id column.
 */
export const formatSnapshotConsumerExternalId = (consumerType: string, consumerId: string): string => `${consumerType}:${consumerId}`;

/** Maps a conventions-manager convention_snapshot_fetches row to code-control's ConventionSnapshotUse. */
export const mapCmSnapshotFetch = (row: CmConventionSnapshotFetch): ConventionSnapshotUse => {
  const external = row.consumer_record_external_id ?? '';
  const separator = external.indexOf(':');
  return {
    id: row.id,
    snapshot_id: row.convention_snapshot_id,
    consumer_type: separator >= 0 ? external.slice(0, separator) : row.consumer_app,
    consumer_id: separator >= 0 ? external.slice(separator + 1) : external,
    software_system_id: null,
    created_at: row.fetched_at ?? row.created_at,
  };
};
