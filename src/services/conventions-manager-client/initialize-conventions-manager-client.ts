import { describeConventionsManagerConfigGap, readConventionsManagerGatewayConfig, readConventionsSource } from './config';

/**
 * Startup log for the conventions source (ADR 013). Config is read on every call, so this only
 * reports; with CONVENTIONS_SOURCE=conventions-manager and a config gap, convention reads will fail.
 */
export const initializeConventionsManagerClient = (): void => {
  const source = readConventionsSource();
  if (source === 'local') {
    console.log('🚀 [conventions] source: local code-control storage (CONVENTIONS_SOURCE=local)');
    return;
  }
  const gap = describeConventionsManagerConfigGap();
  if (gap) {
    console.error(`❌ [conventions] source: conventions-manager, but ${gap}`);
    return;
  }
  const config = readConventionsManagerGatewayConfig();
  console.log(`✅ [conventions] source: conventions-manager via ${config?.gatewayUrl}/${config?.gatewayProjectId} (read-only)`);
};
