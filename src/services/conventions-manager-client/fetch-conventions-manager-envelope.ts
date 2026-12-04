import { readConventionsManagerRequestTimeoutMs } from './config';
import type { ConventionsManagerFetchResult, ConventionsManagerGatewayConfig, ConventionsManagerJsonEnvelope } from './types';

type FetchOptions = {
  method?: 'GET' | 'POST';
  body?: unknown;
  timeoutMs?: number;
};

/**
 * Fetches a `{ success, data }` envelope from conventions-manager through the main gateway, with
 * gate auth. Never throws: timeouts and network failures come back as 502.
 */
export const fetchConventionsManagerEnvelope = async <T>(
  config: ConventionsManagerGatewayConfig,
  url: string,
  options: FetchOptions = {},
): Promise<ConventionsManagerFetchResult<T>> => {
  const timeoutMs = options.timeoutMs ?? readConventionsManagerRequestTimeoutMs();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'x-dispatcher-gate-secret': config.gateSecret,
  };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  try {
    let response: Response;
    try {
      response = await fetch(url, {
        method: options.method ?? 'GET',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });
    } catch (error) {
      if (controller.signal.aborted) {
        return { ok: false, error: `Conventions Manager request timed out after ${timeoutMs}ms`, httpStatus: 502 };
      }
      return { ok: false, error: error instanceof Error ? error.message : 'Conventions Manager request failed', httpStatus: 502 };
    }

    const rawBody = await response.text();
    if (!rawBody.trim()) {
      return { ok: false, error: `Conventions Manager HTTP ${response.status} (empty body)`, httpStatus: response.ok ? 502 : response.status };
    }
    let json: ConventionsManagerJsonEnvelope<T>;
    try {
      json = JSON.parse(rawBody) as ConventionsManagerJsonEnvelope<T>;
    } catch {
      const snippet = rawBody.length > 120 ? `${rawBody.slice(0, 120)}…` : rawBody;
      return {
        ok: false,
        error: snippet.trim() || `Conventions Manager returned non-JSON (${response.status})`,
        httpStatus: response.ok ? 502 : response.status,
      };
    }
    if (!response.ok || json.success === false) {
      return {
        ok: false,
        error: json.error ?? `Conventions Manager HTTP ${response.status}`,
        httpStatus: response.status >= 400 ? response.status : 502,
      };
    }
    return { ok: true, data: json.data as T };
  } finally {
    clearTimeout(timeout);
  }
};
