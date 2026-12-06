import { Router } from 'express';
import { getChangeAiCallDetailHandler } from './routes/get-change-ai-call-detail-handler';
import { getChangeAiCallsHandler } from './routes/get-change-ai-calls-handler';
import { getDataModelChangeHandler } from './routes/get-data-model-change-handler';
import { postStartDataModelChangeHandler } from './routes/post-start-data-model-change-handler';

/** Creates the data-model changes router (mounted at /api/data/data-model-changes). */
export const createDataModelChangesRouter = (): Router => {
  const router = Router();
  router.get('/', getDataModelChangeHandler);
  router.post('/start', postStartDataModelChangeHandler);
  router.get('/runs/:runId/ai-calls', getChangeAiCallsHandler);
  router.get('/runs/:runId/ai-calls/:kind/:exchangeId', getChangeAiCallDetailHandler);
  return router;
};
