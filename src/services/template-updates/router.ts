import { Router } from 'express';
import { getTemplateUpdatePreviewHandler } from './routes/get-template-update-preview-handler';
import { postTemplateUpdateHandler } from './routes/post-template-update-handler';

/**
 * Creates the template updates router (mounted at /api/data/template-updates, ADR 017).
 */
export const createTemplateUpdatesRouter = (): Router => {
  const router = Router();
  router.get('/preview', getTemplateUpdatePreviewHandler);
  router.post('/', postTemplateUpdateHandler);
  return router;
};
