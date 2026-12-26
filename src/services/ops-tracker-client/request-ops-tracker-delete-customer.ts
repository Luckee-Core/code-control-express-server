import { describeOpsTrackerExpressGatewayConfigGap, readOpsTrackerExpressGatewayConfig } from './config';
import { buildOpsTrackerGatewayUrl } from './build-ops-tracker-gateway-url';
import { fetchOpsTrackerGatewayEnvelope } from './fetch-ops-tracker-gateway-envelope';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The gateway may have to start My Ops Tracker first. */
const TIMEOUT_MS = 30_000;

/**
 * Deletes a CRM customer through My Ops Tracker's API (DELETE /api/data/customers/:id) and the
 * express gateway. There is no fallback to its storage: only its own API may write there.
 */
export const requestOpsTrackerDeleteCustomer = async (
  customerId: string,
): Promise<{ success: true } | { success: false; error: string; status: number }> => {
  if (!UUID_PATTERN.test(customerId)) {
    return { success: false, error: 'Invalid customer id', status: 400 };
  }

  const config = readOpsTrackerExpressGatewayConfig();
  if (!config) {
    return {
      success: false,
      error: describeOpsTrackerExpressGatewayConfigGap() ?? 'Express gateway not configured',
      status: 503,
    };
  }

  const url = buildOpsTrackerGatewayUrl(config, `/api/data/customers/${customerId}`);
  const result = await fetchOpsTrackerGatewayEnvelope<void>(config, url, { method: 'DELETE', timeoutMs: TIMEOUT_MS });
  if (result.ok) {
    return { success: true };
  }
  const { error, httpStatus } = result;
  return { success: false, error, status: httpStatus >= 400 && httpStatus < 600 ? httpStatus : 502 };
};
