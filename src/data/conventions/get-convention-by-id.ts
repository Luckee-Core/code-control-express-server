import type { Convention } from '../../model/convention';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';
import { isConventionsManagerSource, cmGetConventionById } from '../../services/conventions-manager-client';

/**
 * Loads one convention (null when missing). (Storage Express invoke)
 * With CONVENTIONS_SOURCE=conventions-manager, served from conventions-manager through the gateway (ADR 013).
 */
export const getConventionById = async (
  client: CanonicalDataClient,
  id: string,
): Promise<Convention | null> =>
  isConventionsManagerSource()
    ? cmGetConventionById(id)
    : invokeCanonicalDataOperation<Convention | null>(client, 'getConventionById', [id]);
