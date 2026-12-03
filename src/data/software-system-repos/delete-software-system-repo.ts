import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/**
 * Deletes a software_system_repos row via Storage Express; false when not found.
 * Removes Code Control's link only; the GitHub repo is untouched.
 */
export const deleteSoftwareSystemRepo = async (client: CanonicalDataClient, id: string): Promise<boolean> =>
  invokeCanonicalDataOperation<boolean>(client, 'deleteSoftwareSystemRepo', [id]);
