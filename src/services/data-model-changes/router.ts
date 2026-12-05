import { Router } from 'express';
import { getDataModelChangeHandler } from './routes/get-data-model-change-handler';
import { postStartDataModelChangeHandler } from './routes/post-start-data-model-change-handler';

/** Creates the data-model changes router (mounted at /api/data/data-model-changes). */
export const createDataModelChangesRouter = (): Router => {
  const router = Router();
  router.get('/', getDataModelChangeHandler);
  router.post('/start', postStartDataModelChangeHandler);
  return router;
};
