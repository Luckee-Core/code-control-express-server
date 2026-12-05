import { getTicketBuildRepoById, updateTicketBuildRepo } from '../../data/ticket-build-repos';
import { getTicketBuildById } from '../../data/ticket-builds';
import type { TicketBuildRepo } from '../../model/ticket-build-repo';
import type { CanonicalDataClient } from '../canonical-data-client';
import { TicketBuildRequestError } from '../ticket-builds/ticket-build-request-error';

/**
 * Includes or excludes one repo while the plan waits for review. Plan text is not edited by hand:
 * changes go through revise, so every code plan version is an AI output (ADR 013).
 */
export const processUpdateTicketBuildRepo = async (
  client: CanonicalDataClient,
  id: string,
  input: { included: boolean },
): Promise<TicketBuildRepo> => {
  const repo = await getTicketBuildRepoById(client, id);
  if (!repo) throw new TicketBuildRequestError(404, 'Ticket build repo not found');
  const build = await getTicketBuildById(client, repo.ticket_build_id);
  if (!build || build.status !== 'plan_ready') {
    throw new TicketBuildRequestError(409, 'Repos can only be included or excluded while the plan is waiting for review');
  }
  return (
    (await updateTicketBuildRepo(client, id, {
      included: input.included,
      status: input.included ? 'pending' : 'skipped',
    })) ?? repo
  );
};
