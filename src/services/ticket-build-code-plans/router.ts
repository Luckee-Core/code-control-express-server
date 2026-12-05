import { Router } from 'express';
import * as handlers from './routes';

/**
 * Creates the ticket build code plans router (mounted at /api/data/ticket-build-code-plans): plan
 * versions of a build, one plan's per-repo file plans, its AI calls and one call's bodies (ADR 013).
 * Plans are written by the ticket-builds create/revise routes.
 */
export const createTicketBuildCodePlansRouter = (): Router => {
  const router = Router();
  router.get('/', handlers.getCodePlansHandler);
  router.get('/ai-calls/:kind/:exchangeId', handlers.getCodePlanAiCallDetailHandler);
  router.get('/:id/repos', handlers.getCodePlanReposHandler);
  router.get('/:id/ai-calls', handlers.getCodePlanAiCallsHandler);
  return router;
};
