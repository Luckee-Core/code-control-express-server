import type { ConventionChange } from '../../model/convention-change';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource } from '../../services/conventions-manager-client';

/**
 * Moves still-proposed rows to rejected or superseded (by ids and/or source). (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager this is a logged no-op: closing a change request needs
 * PATCH /:id, which the gateway can't reach yet (literal paths only).
 */
export const closeProposedConventionChanges = async (
  client: CanonicalDataClient,
  input: { status: 'rejected' | 'superseded'; ids?: string[]; source_type?: string; source_id?: string; reason?: string },
): Promise<ConventionChange[]> =>
  isConventionsManagerSource()
    ? (console.warn('⚠️ [conventions] closeProposedConventionChanges skipped: proposals are change requests in Conventions Manager; close them there', input),
      Promise.resolve([]))
    : invokeCanonicalDataOperation<ConventionChange[]>(client, 'closeProposedConventionChanges', [input]);
