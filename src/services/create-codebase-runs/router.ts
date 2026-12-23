import { Router } from 'express';
import * as handlers from './routes';

/**
 * Creates the create-codebase runs router (mounted at /api/data/create-codebase-runs): start from a status
 * update, read a run (polling), and its AI calls.
 */
export const createCreateCodebaseRunsRouter = (): Router => {
  const router = Router();
  router.post('/from-update', handlers.postCreateCodebaseFromUpdateHandler);
  router.get('/:id', handlers.getCreateCodebaseRunHandler);
  router.get('/:id/ai-calls', handlers.getCreateCodebaseAiCallsHandler);
  router.get('/:id/ai-calls/:kind/:exchangeId', handlers.getCreateCodebaseAiCallHandler);
  return router;
};
