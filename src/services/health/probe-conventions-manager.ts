import { readConventionsManagerGatewayConfig, readConventionsSource } from '../conventions-manager-client';
import { buildConventionsManagerUrl } from '../conventions-manager-client/build-conventions-manager-url';
import { fetchConventionsManagerEnvelope } from '../conventions-manager-client/fetch-conventions-manager-envelope';

export type ConventionsManagerProbe = {
  source: 'conventions-manager' | 'local';
  conventionsManager: 'ok' | 'error' | 'unconfigured' | 'not_used';
  detail: string | null;
  checkedAt: number;
};

const CACHE_MS = 10_000;
const PROBE_TIMEOUT_MS = 5_000;

let lastProbe: ConventionsManagerProbe | null = null;

/**
 * Non-fatal health of the conventions source (ADR 013): pings conventions-manager's gate-exposed
 * storage health through the main gateway. Only checked when CONVENTIONS_SOURCE=conventions-manager.
 */
export const probeConventionsManager = async (): Promise<ConventionsManagerProbe> => {
  const source = readConventionsSource();
  if (source === 'local') return { source, conventionsManager: 'not_used', detail: null, checkedAt: Date.now() };
  if (lastProbe && Date.now() - lastProbe.checkedAt < CACHE_MS) return lastProbe;

  const config = readConventionsManagerGatewayConfig();
  if (!config) {
    lastProbe = { source, conventionsManager: 'unconfigured', detail: 'MAIN_GATEWAY_URL / DISPATCHER_GATE_SECRET missing', checkedAt: Date.now() };
    return lastProbe;
  }
  const result = await fetchConventionsManagerEnvelope<unknown>(config, buildConventionsManagerUrl(config, '/api/storage/health'), {
    timeoutMs: PROBE_TIMEOUT_MS,
  });
  lastProbe = {
    source,
    conventionsManager: result.ok ? 'ok' : 'error',
    detail: result.ok ? null : `${result.httpStatus}: ${result.error}`,
    checkedAt: Date.now(),
  };
  return lastProbe;
};
