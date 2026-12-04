import type { ConventionsManagerGatewayConfig, ConventionsSource } from './types';

const normalizeBaseUrl = (url: string): string => url.replace(/\/$/, '');

const readPositiveNumber = (raw: string | undefined, fallback: number): number => {
  const parsed = Number(raw?.trim() || fallback);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

/**
 * Main gateway origin (`http://host:3010`), no project segment. Same variable as the canonical
 * data client and the ops-tracker client (ADR 010).
 */
export const readMainGatewayUrl = (): string | null => {
  const url = process.env.MAIN_GATEWAY_URL?.trim();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return normalizeBaseUrl(`${parsed.protocol}//${parsed.host}`);
  } catch {
    return normalizeBaseUrl(url);
  }
};

export const readDispatcherGateSecret = (): string | null => process.env.DISPATCHER_GATE_SECRET?.trim() || null;

/** Gateway project id for conventions-manager. */
export const readConventionsManagerGatewayProjectId = (): string =>
  process.env.CONVENTIONS_MANAGER_GATEWAY_PROJECT_ID?.trim() || 'conventions-manager';

/**
 * CONVENTIONS_SOURCE: `conventions-manager` reads conventions through the gateway (code-control is
 * read-only); `local` (the default until cutover, and the rollback switch) uses code-control storage.
 */
export const readConventionsSource = (): ConventionsSource =>
  process.env.CONVENTIONS_SOURCE?.trim().toLowerCase() === 'conventions-manager' ? 'conventions-manager' : 'local';

export const isConventionsManagerSource = (): boolean => readConventionsSource() === 'conventions-manager';

/** Per-request timeout; generous because the first call may cold-spawn the dispatcher, storage and API. */
export const readConventionsManagerRequestTimeoutMs = (): number =>
  readPositiveNumber(process.env.CONVENTIONS_MANAGER_REQUEST_TIMEOUT_MS, 60_000);

/** How long the in-memory convention catalog is served before it is refreshed. */
export const readConventionsCatalogCacheMs = (): number => readPositiveNumber(process.env.CONVENTIONS_CATALOG_CACHE_MS, 30_000);

/** Conventions-manager web origin, for "edit it there" links in 410 responses. */
export const readConventionsManagerWebUrl = (): string | null => {
  const url = process.env.CONVENTIONS_MANAGER_WEB_URL?.trim();
  return url ? normalizeBaseUrl(url) : null;
};

/** What is missing from .env for gateway reads, or null when configured. */
export const describeConventionsManagerConfigGap = (): string | null => {
  const missing: string[] = [];
  if (!readMainGatewayUrl()) missing.push('MAIN_GATEWAY_URL');
  if (!readDispatcherGateSecret()) missing.push('DISPATCHER_GATE_SECRET');
  return missing.length > 0 ? `Conventions Manager gateway: set ${missing.join(', ')} in code-control-express-server/.env` : null;
};

/** Resolved gateway config for conventions-manager calls, or null when not configured. */
export const readConventionsManagerGatewayConfig = (): ConventionsManagerGatewayConfig | null => {
  const gatewayUrl = readMainGatewayUrl();
  const gateSecret = readDispatcherGateSecret();
  if (!gatewayUrl || !gateSecret) return null;
  return { gatewayUrl, gatewayProjectId: readConventionsManagerGatewayProjectId(), gateSecret };
};
