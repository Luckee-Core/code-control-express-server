import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Distinct convention change ids that already have propagation rows. (Storage Express invoke)
 */
export const listPropagatedConventionChangeIds = async (client: CanonicalDataClient): Promise<string[]> =>
  invokeCanonicalDataOperation<string[]>(client, 'listPropagatedConventionChangeIds', []);
