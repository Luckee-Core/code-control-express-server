import type { Convention } from '../../../model/convention';
import { getConventionsManagerCatalog } from '../catalog/get-conventions-manager-catalog';

/** getConventionById from conventions-manager's catalog (ids were preserved by the import); null when missing. */
export const cmGetConventionById = async (id: string): Promise<Convention | null> =>
  (await getConventionsManagerCatalog()).conventionById.get(id) ?? null;
