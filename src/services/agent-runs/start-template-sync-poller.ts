import { getManagedCanonicalDataClient } from '../canonical-data-client';
import { isConventionsManagerSource } from '../conventions-manager-client';
import { syncTemplateDrafts } from './sync-template-drafts';

const DEFAULT_INTERVAL_MS = 300_000;

let timer: NodeJS.Timeout | null = null;
let running = false;

/** CONVENTION_SYNC_INTERVAL_MS, default 5 minutes. */
const readIntervalMs = (): number => {
  const parsed = Number(process.env.CONVENTION_SYNC_INTERVAL_MS?.trim() || DEFAULT_INTERVAL_MS);
  return Number.isFinite(parsed) && parsed >= 10_000 ? parsed : DEFAULT_INTERVAL_MS;
};

/**
 * One propagation sweep, skipped when one is already running. Errors are logged, never thrown.
 */
export const runTemplateSyncSweep = async (): Promise<number> => {
  const client = getManagedCanonicalDataClient();
  if (!client || running) return 0;
  running = true;
  try {
    const runs = await syncTemplateDrafts(client);
    if (runs.length > 0) console.log('✅ [agent-runs] Template sync sweep', { templateDrafts: runs.length });
    return runs.length;
  } catch (error) {
    console.error('❌ [agent-runs] Template sync sweep failed', error instanceof Error ? error.message : error);
    return 0;
  } finally {
    running = false;
  }
};

/**
 * With CONVENTIONS_SOURCE=conventions-manager, convention edits happen in Conventions Manager, so
 * code-control no longer sees them as they happen: sweep for unpropagated changes on an interval
 * (CONVENTION_SYNC_INTERVAL_MS) instead. In local mode manual edits still schedule their own sweep.
 */
export const startTemplateSyncPoller = (): void => {
  if (!isConventionsManagerSource() || timer) return;
  const intervalMs = readIntervalMs();
  timer = setInterval(() => void runTemplateSyncSweep(), intervalMs);
  timer.unref();
  console.log('🚀 [agent-runs] Template sync poller started', { intervalMs });
};
