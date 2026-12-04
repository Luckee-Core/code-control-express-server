import type { ConventionChange, ProposedConventionChangeInput } from '../../model/convention-change';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmRecordProposedConventionChanges } from '../../services/conventions-manager-client';

/**
 * Records AI-proposed changes as proposed ledger rows. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const recordProposedConventionChanges = async (
  client: CanonicalDataClient,
  changes: ProposedConventionChangeInput[],
): Promise<ConventionChange[]> =>
  isConventionsManagerSource()
    ? cmRecordProposedConventionChanges(changes)
    : invokeCanonicalDataOperation<ConventionChange[]>(client, 'recordProposedConventionChanges', [changes]);
