import { deleteSoftwareSystemRepo, getSoftwareSystemReposBySoftwareSystemId } from '../../data/software-system-repos';
import type { CanonicalDataClient } from '../canonical-data-client';

/**
 * Removes one of a project's repos from Code Control. Never calls GitHub, so the repo itself
 * stays on GitHub. False when the repo is not in the project.
 */
export const processDeleteRepo = async (
  client: CanonicalDataClient,
  input: { projectId: string; repoId: string },
): Promise<boolean> => {
  const repos = await getSoftwareSystemReposBySoftwareSystemId(client, input.projectId);
  if (!repos.some((repo) => repo.id === input.repoId)) {
    return false;
  }
  return deleteSoftwareSystemRepo(client, input.repoId);
};
