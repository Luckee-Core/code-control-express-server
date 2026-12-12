import { getSoftwareSystemById } from '../../data/software-systems';
import type { ProposedTable } from '../../model/data-model-proposal';
import type { CanonicalDataClient } from '../canonical-data-client';
import { crudRouteEndpoints, dispatcherProjectId } from '../codegen';
import { migrationPath, nextMigrationNumber } from '../data-model-changes/next-migration-number';
import { renderRouteExposureMigration } from './render-route-exposure-migration';

/**
 * The storage migration that exposes new tables' API routes on the gateway and disables those of
 * removed tables, numbered after every migration in `existingPaths`. Null when nothing changes or the
 * project has no dispatcher yet (its first Dispatcher delivery exposes every route).
 */
export const buildRouteExposure = async (
  client: CanonicalDataClient,
  input: { softwareSystemId: string; version: number; added: ProposedTable[]; removed: ProposedTable[]; existingPaths: Iterable<string> },
): Promise<{ path: string; sql: string; exposed: number; retired: number } | null> => {
  if (input.added.length === 0 && input.removed.length === 0) return null;
  const system = await getSoftwareSystemById(client, input.softwareSystemId);
  if (!system?.dispatcher_delivered_at) return null;
  const projectId = dispatcherProjectId(system.name);
  const apiServiceId = `${projectId}-api`;
  const added = crudRouteEndpoints(projectId, apiServiceId, input.added);
  const removed = crudRouteEndpoints(projectId, apiServiceId, input.removed);
  const rendered = renderRouteExposureMigration({
    path: migrationPath(nextMigrationNumber(input.existingPaths), `expose_api_routes_v${input.version}`),
    projectId,
    version: input.version,
    added,
    removed,
  });
  return rendered ? { ...rendered, exposed: added.length, retired: removed.length } : null;
};
