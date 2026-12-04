import { Router } from 'express';
import { deleteConventionExampleHandler } from './routes/delete-convention-example-handler';
import { deleteConventionHandler } from './routes/delete-convention-handler';
import { deleteConventionSourceHandler } from './routes/delete-convention-source-handler';
import { getConventionChangesHandler } from './routes/get-convention-changes-handler';
import { getConventionDetailHandler } from './routes/get-convention-detail-handler';
import { getConventionOptionsHandler } from './routes/get-convention-options-handler';
import { getConventionSnapshotByIdHandler } from './routes/get-convention-snapshot-by-id-handler';
import { getConventionSnapshotUsesHandler } from './routes/get-convention-snapshot-uses-handler';
import { getConventionSnapshotsHandler } from './routes/get-convention-snapshots-handler';
import { getConventionVocabularyHandler } from './routes/get-convention-vocabulary-handler';
import { getConventionsCatalogHandler } from './routes/get-conventions-catalog-handler';
import { getConventionsContextHandler } from './routes/get-conventions-context-handler';
import { getConventionsHandler } from './routes/get-conventions-handler';
import { patchUpdateConventionExampleHandler } from './routes/patch-update-convention-example-handler';
import { patchUpdateConventionHandler } from './routes/patch-update-convention-handler';
import { postCreateAiContextSnapshotHandler } from './routes/post-create-ai-context-snapshot-handler';
import { postCreateConventionExampleHandler } from './routes/post-create-convention-example-handler';
import { postCreateConventionHandler } from './routes/post-create-convention-handler';
import { postCreateConventionSourceHandler } from './routes/post-create-convention-source-handler';
import { postPreviewAiContextHandler } from './routes/post-preview-ai-context-handler';
import { putReplaceConventionRolesHandler } from './routes/put-replace-convention-roles-handler';
import { rejectConventionWriteHandler } from './routes/reject-convention-write-handler';

/**
 * Creates the conventions router (mounted at /api/data/conventions).
 * Static paths are registered before `/:id`. Write routes pass rejectConventionWriteHandler first:
 * with CONVENTIONS_SOURCE=conventions-manager they answer 410 (ADR 013).
 */
export const createConventionsRouter = (): Router => {
  const router = Router();
  router.get('/', getConventionsHandler);
  router.get('/catalog', getConventionsCatalogHandler);
  router.get('/context', getConventionsContextHandler);
  router.get('/options', getConventionOptionsHandler);
  router.get('/vocabulary', getConventionVocabularyHandler);
  router.post('/ai-context/preview', postPreviewAiContextHandler);
  router.post('/ai-context/snapshots', postCreateAiContextSnapshotHandler);
  router.get('/changes', getConventionChangesHandler);
  router.get('/snapshots', getConventionSnapshotsHandler);
  router.get('/snapshots/:snapshotId', getConventionSnapshotByIdHandler);
  router.get('/snapshots/:snapshotId/uses', getConventionSnapshotUsesHandler);
  router.patch('/examples/:exampleId', rejectConventionWriteHandler, patchUpdateConventionExampleHandler);
  router.delete('/examples/:exampleId', rejectConventionWriteHandler, deleteConventionExampleHandler);
  router.delete('/sources/:sourceId', rejectConventionWriteHandler, deleteConventionSourceHandler);
  router.post('/', rejectConventionWriteHandler, postCreateConventionHandler);
  router.get('/:id', getConventionDetailHandler);
  router.patch('/:id', rejectConventionWriteHandler, patchUpdateConventionHandler);
  router.delete('/:id', rejectConventionWriteHandler, deleteConventionHandler);
  router.get('/:id/changes', getConventionChangesHandler);
  router.put('/:id/roles', rejectConventionWriteHandler, putReplaceConventionRolesHandler);
  router.post('/:id/examples', rejectConventionWriteHandler, postCreateConventionExampleHandler);
  router.post('/:id/sources', rejectConventionWriteHandler, postCreateConventionSourceHandler);
  return router;
};
