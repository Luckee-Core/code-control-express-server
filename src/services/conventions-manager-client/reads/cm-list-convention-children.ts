import { getConventionsManagerCatalog } from '../catalog/get-conventions-manager-catalog';
import type { ConventionsCatalog } from '../types';

type ChildListName = 'roles' | 'examples' | 'sources';

/**
 * Role links, examples or sources for one convention, or all of them when conventionId is null —
 * the listConventionRoles / listConventionExamples / listConventionSources contract. The catalog is
 * sorted with convention_id first, so filtering one convention keeps code-control's per-convention order.
 */
export const cmListConventionChildren = async <K extends ChildListName>(
  name: K,
  conventionId: string | null = null,
): Promise<ConventionsCatalog[K]> => {
  const rows = (await getConventionsManagerCatalog())[name] as { convention_id: string }[];
  const result = conventionId === null ? [...rows] : rows.filter((row) => row.convention_id === conventionId);
  return result as ConventionsCatalog[K];
};
