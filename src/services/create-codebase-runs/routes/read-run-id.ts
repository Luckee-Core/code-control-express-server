import type { Request } from 'express';
import { readRouteParam } from '../../../utils/http/read-route-param';
import { CreateCodebaseRequestError } from '../create-codebase-request-error';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The `:id` (or another uuid) route param; 404 when it is not a uuid (no run can match it). */
export const readUuidParam = (req: Request, name: string): string => {
  const value = readRouteParam(req, name)?.trim() ?? '';
  if (!UUID_PATTERN.test(value)) throw new CreateCodebaseRequestError(404, 'Create codebase run not found');
  return value;
};
