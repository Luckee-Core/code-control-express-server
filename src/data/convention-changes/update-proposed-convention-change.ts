import type { ConventionChange, UpdateProposedConventionChangeInput } from '../../model/convention-change';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, ConventionsReadOnlyError } from '../../services/conventions-manager-client';

/**
 * Edits a proposed ledger row before it is applied; null when no longer proposed. (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, rejects: conventions are edited in Conventions Manager (ADR 013).
 */
export const updateProposedConventionChange = async (
  client: CanonicalDataClient,
  id: string,
  input: UpdateProposedConventionChangeInput,
): Promise<ConventionChange | null> =>
  isConventionsManagerSource()
    ? Promise.reject(new ConventionsReadOnlyError('updateProposedConventionChange'))
    : invokeCanonicalDataOperation<ConventionChange | null>(client, 'updateProposedConventionChange', [id, input]);
