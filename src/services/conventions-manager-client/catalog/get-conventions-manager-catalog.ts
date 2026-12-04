import { readConventionsCatalogCacheMs } from '../config';
import type { ConventionsCatalog } from '../types';
import { loadConventionsManagerCatalog } from './load-conventions-manager-catalog';

let cached: ConventionsCatalog | null = null;
let inFlight: Promise<ConventionsCatalog> | null = null;

/**
 * The convention catalog from conventions-manager, cached in memory for CONVENTIONS_CATALOG_CACHE_MS.
 * Concurrent callers share one load. If a refresh fails while a cached copy exists, the stale copy
 * is served (⚠️ logged); with no cached copy the error is thrown. Never falls back to local storage.
 */
export const getConventionsManagerCatalog = async (): Promise<ConventionsCatalog> => {
  if (cached && Date.now() - cached.loadedAt < readConventionsCatalogCacheMs()) return cached;
  if (inFlight) return inFlight;

  inFlight = loadConventionsManagerCatalog()
    .then((catalog) => {
      cached = catalog;
      return catalog;
    })
    .catch((error: unknown) => {
      if (cached) {
        console.warn('⚠️ [conventions-manager-catalog] refresh failed; serving stale catalog', {
          ageMs: Date.now() - cached.loadedAt,
          error: error instanceof Error ? error.message : String(error),
        });
        return cached;
      }
      throw error;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
};

/** Drops the cached catalog so the next read reloads it (admin refresh, tests). */
export const invalidateConventionsManagerCatalog = (): void => {
  cached = null;
};
