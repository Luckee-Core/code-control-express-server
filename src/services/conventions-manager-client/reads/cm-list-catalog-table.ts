import { getConventionsManagerCatalog } from '../catalog/get-conventions-manager-catalog';
import type { ConventionsCatalog } from '../types';

type CatalogListName = 'domains' | 'topics' | 'columnTypes' | 'standardColumns' | 'lifecycleOptions' | 'tableArchetypes';

/**
 * A whole catalog list (domains, topics or a data_model vocabulary), already in code-control's
 * order. Returns a copy so callers can't mutate the cache.
 */
export const cmListCatalogTable = async <K extends CatalogListName>(name: K): Promise<ConventionsCatalog[K]> =>
  [...(await getConventionsManagerCatalog())[name]] as ConventionsCatalog[K];
