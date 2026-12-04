import type { ConventionsManagerGatewayConfig, ConventionsManagerQuery } from './types';

/**
 * `${gatewayUrl}/${projectId}${childPath}?query`. Only literal list paths are exposed through the
 * gateway (no `:id` segments), so filters always travel as query parameters.
 */
export const buildConventionsManagerUrl = (
  config: ConventionsManagerGatewayConfig,
  childPath: string,
  query: ConventionsManagerQuery = {},
): string => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const search = params.toString();
  return `${config.gatewayUrl}/${config.gatewayProjectId}${childPath}${search ? `?${search}` : ''}`;
};
