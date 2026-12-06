import type { ProposedTable } from '../../model/data-model-proposal';
import { buildTableNames } from './crud-operations';
import type { DispatcherEndpoint } from './dispatcher-plan';

/** First sort_order of API routes, after the storage trio (10-30). */
const API_SORT_BASE = 1000;

/**
 * The gateway rows for every table's generated API routes. The express CRUD template mounts each
 * table at /api/data/{folder} with list, create, get, update and delete (express ADR 015).
 */
export const crudRouteEndpoints = (projectId: string, apiServiceId: string, tables: ProposedTable[]): DispatcherEndpoint[] =>
  tables.flatMap((table, index) => {
    const names = buildTableNames(table);
    const base = `/api/data/${names.folder}`;
    const id = (suffix: string) => `${projectId}-api-${names.folder}-${suffix}`;
    const sort = API_SORT_BASE + index * 10;
    const rows: DispatcherEndpoint[] = [
      { id: id('list'), service_id: apiServiceId, method: 'GET', path: base, summary: `List ${table.name}`, requires_body: false, sort_order: sort },
      { id: id('create'), service_id: apiServiceId, method: 'POST', path: base, summary: `Create a ${table.entity} row`, requires_body: true, sort_order: sort + 1 },
      { id: id('get'), service_id: apiServiceId, method: 'GET', path: `${base}/:id`, summary: `Get one ${table.entity} row`, requires_body: false, sort_order: sort + 2 },
      { id: id('update'), service_id: apiServiceId, method: 'PATCH', path: `${base}/:id`, summary: `Update a ${table.entity} row`, requires_body: true, sort_order: sort + 3 },
      { id: id('delete'), service_id: apiServiceId, method: 'DELETE', path: `${base}/:id`, summary: `Delete a ${table.entity} row`, requires_body: false, sort_order: sort + 4 },
    ];
    return rows;
  });
