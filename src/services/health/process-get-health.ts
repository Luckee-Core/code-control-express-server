import { getManagedCanonicalDataClient } from '../canonical-data-client';
import { probeCanonicalData } from './probe-canonical-data';
import { probeConventionsManager } from './probe-conventions-manager';

export type HealthReport = {
  status: 'ok' | 'degraded';
  message: string;
  canonicalData: 'ok' | 'unconfigured' | 'error';
  canonicalDataDetail: string | null;
  gatewayUrl: string | null;
  gatewayProjectId: string | null;
  directUrl: string | null;
  database: 'ok' | 'unconfigured' | 'error';
  /** Where conventions come from (ADR 013). Informational: never makes the report degraded. */
  conventionsSource: 'conventions-manager' | 'local';
  conventionsManager: 'ok' | 'error' | 'unconfigured' | 'not_used';
  conventionsManagerDetail: string | null;
  timestamp: string;
  environment: string;
};

/**
 * Builds the health report: process liveness plus this API's own data plane (probeCanonicalData).
 * It does not call My Ops Tracker — CRM reads report their own errors when used. Conventions Manager
 * (the conventions source) is reported but never degrades the status.
 */
export const processGetHealth = async (): Promise<HealthReport> => {
  console.log('🔍 [health.processGetHealth] Probing canonical data…');
  const client = getManagedCanonicalDataClient();
  const [probe, conventions] = await Promise.all([probeCanonicalData(), probeConventionsManager()]);

  const canonicalOk = probe.canonicalData === 'ok';
  const dbOk = probe.database === 'ok' || probe.database === 'unconfigured';
  const status = canonicalOk && dbOk ? 'ok' : 'degraded';

  const report: HealthReport = {
    status,
    message: 'Code Control Express Server is running',
    canonicalData: probe.canonicalData,
    canonicalDataDetail: probe.detail,
    gatewayUrl: client?.accessMode === 'gateway' ? client.gatewayUrl : null,
    gatewayProjectId: client?.accessMode === 'gateway' ? client.gatewayProjectId : null,
    directUrl: client?.accessMode === 'direct' ? client.directUrl : null,
    database: probe.database,
    conventionsSource: conventions.source,
    conventionsManager: conventions.conventionsManager,
    conventionsManagerDetail: conventions.detail,
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  };

  if (status === 'ok') {
    console.log('✅ [health.processGetHealth] Stack healthy', {
      canonicalData: report.canonicalData,
      database: report.database,
      directUrl: report.directUrl,
      gatewayUrl: report.gatewayUrl,
    });
  } else {
    console.warn('⚠️ [health.processGetHealth] Stack degraded', {
      canonicalData: report.canonicalData,
      database: report.database,
      directUrl: report.directUrl,
      gatewayUrl: report.gatewayUrl,
      detail: report.canonicalDataDetail,
    });
  }

  return report;
};
