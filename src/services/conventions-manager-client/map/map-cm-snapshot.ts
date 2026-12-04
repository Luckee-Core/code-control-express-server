import type { ConventionSnapshot } from '../../../model/convention-snapshot';
import type { CmConventionSnapshot } from '../../../model/conventions-manager';
import type { ConventionsCatalog } from '../types';

/** Maps a conventions-manager convention_snapshots row to code-control's ConventionSnapshot (ids → keys, content → text). */
export const mapCmSnapshot = (row: CmConventionSnapshot, catalog: ConventionsCatalog): ConventionSnapshot => ({
  id: row.id,
  domain_key: catalog.domainKeyById.get(row.convention_domain_id) ?? row.convention_domain_id,
  role_key: catalog.roleKeyById.get(row.codebase_role_id) ?? row.codebase_role_id,
  content_hash: row.content_hash,
  text: row.content,
  convention_keys: row.convention_keys ?? [],
  convention_count: row.convention_count,
  format_version: row.format_version,
  created_at: row.created_at,
});
