import { Router } from 'express';
import * as handlers from './routes';

/**
 * Creates the ticket builds router (mounted at /api/data/ticket-builds): list, create (plan in the
 * background), get (polling: syncs agents and PRs), revise the code plan,
 * start agents (ADR 013).
 */
export const createTicketBuildsRouter = (): Router => {
  const router = Router();
  router.get('/', handlers.getTicketBuildsHandler);
  router.post('/', handlers.postCreateTicketBuildHandler);
  router.get('/:id', handlers.getTicketBuildHandler);
  router.post('/:id/revise', handlers.postReviseTicketBuildHandler);
  router.post('/:id/start', handlers.postStartTicketBuildHandler);
  return router;
};
