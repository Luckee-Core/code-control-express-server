import { buildConventionsManagerUrl } from './build-conventions-manager-url';
import { describeConventionsManagerConfigGap, readConventionsManagerGatewayConfig } from './config';
import { fetchConventionsManagerEnvelope } from './fetch-conventions-manager-envelope';

/**
 * POST /api/data/{table} on conventions-manager through the gateway. Only the tables code-control
 * may write as a consumer are exposed: convention-snapshots, convention-snapshot-fetches and
 * convention-change-requests. Throws with a clear message on failure.
 */
export const createConventionsManagerRow = async <T>(table: string, body: Record<string, unknown>): Promise<T> => {
  const config = readConventionsManagerGatewayConfig();
  if (!config) throw new Error(describeConventionsManagerConfigGap() ?? 'Conventions Manager gateway is not configured');
  const result = await fetchConventionsManagerEnvelope<T>(config, buildConventionsManagerUrl(config, `/api/data/${table}`), {
    method: 'POST',
    body,
  });
  if (!result.ok) throw new Error(`Conventions Manager create ${table} failed (${result.httpStatus}): ${result.error}`);
  return result.data;
};
