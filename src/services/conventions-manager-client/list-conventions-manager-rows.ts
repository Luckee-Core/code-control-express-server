import { buildConventionsManagerUrl } from './build-conventions-manager-url';
import { describeConventionsManagerConfigGap, readConventionsManagerGatewayConfig } from './config';
import { fetchConventionsManagerEnvelope } from './fetch-conventions-manager-envelope';
import type { ConventionsManagerQuery } from './types';

/**
 * GET /api/data/{table} on conventions-manager through the gateway. Each list endpoint applies at
 * most one id filter; callers filter the rest in memory. Throws with a clear message on failure.
 */
export const listConventionsManagerRows = async <T>(table: string, query: ConventionsManagerQuery = {}): Promise<T[]> => {
  const config = readConventionsManagerGatewayConfig();
  if (!config) throw new Error(describeConventionsManagerConfigGap() ?? 'Conventions Manager gateway is not configured');
  const result = await fetchConventionsManagerEnvelope<T[]>(config, buildConventionsManagerUrl(config, `/api/data/${table}`, query));
  if (!result.ok) throw new Error(`Conventions Manager ${table} failed (${result.httpStatus}): ${result.error}`);
  if (!Array.isArray(result.data)) throw new Error(`Conventions Manager ${table} did not return a list`);
  return result.data;
};
