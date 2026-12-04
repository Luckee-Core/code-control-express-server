import type { Convention, ListConventionsFilter } from '../../../model/convention';
import { getConventionsManagerCatalog } from '../catalog/get-conventions-manager-catalog';

/**
 * listConventions from conventions-manager's catalog: same filters (domain_key, topic_key, status,
 * severity, role_key) and the same order as code-control storage.
 */
export const cmListConventions = async (filter: ListConventionsFilter = {}): Promise<Convention[]> => {
  const catalog = await getConventionsManagerCatalog();
  const roleConventionIds = filter.role_key
    ? new Set(catalog.roles.filter((row) => row.role_key === filter.role_key).map((row) => row.convention_id))
    : null;
  return catalog.conventions.filter(
    (row) =>
      (!filter.domain_key || row.domain_key === filter.domain_key) &&
      (!filter.topic_key || row.topic_key === filter.topic_key) &&
      (!filter.status || row.status === filter.status) &&
      (!filter.severity || row.severity === filter.severity) &&
      (!roleConventionIds || roleConventionIds.has(row.id)),
  );
};
