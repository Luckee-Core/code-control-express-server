import type { ConventionChange, ProposedConventionChangeInput } from '../../../model/convention-change';
import type { CmConventionChangeRequest } from '../../../model/conventions-manager';
import { getConventionsManagerCatalog } from '../catalog/get-conventions-manager-catalog';
import { createConventionsManagerRow } from '../create-conventions-manager-row';
import { listConventionsManagerRows } from '../list-conventions-manager-rows';
import { mapCmChangeRequest, toCmChangeRequestBody } from '../map/map-cm-change-request';

/**
 * recordProposedConventionChanges with conventions-manager as the owner: each proposal becomes a
 * convention change request (source_app code-control, source_record_external_id = the agent run id).
 * The owner accepts or rejects it in conventions-manager. Returns the requests in proposal form.
 */
export const cmRecordProposedConventionChanges = async (proposals: ProposedConventionChangeInput[]): Promise<ConventionChange[]> => {
  const catalog = await getConventionsManagerCatalog();
  const created: ConventionChange[] = [];
  for (const proposal of proposals) {
    const row = await createConventionsManagerRow<CmConventionChangeRequest>('convention-change-requests', toCmChangeRequestBody(proposal, catalog));
    created.push(mapCmChangeRequest(row, catalog));
  }
  console.log('📤 [conventions-manager] submitted convention change requests', { count: created.length });
  return created;
};

/** code-control's own change requests in conventions-manager, in proposal form (other apps' requests are left out). */
export const cmListCodeControlChangeRequests = async (): Promise<ConventionChange[]> => {
  const [catalog, rows] = await Promise.all([
    getConventionsManagerCatalog(),
    listConventionsManagerRows<CmConventionChangeRequest>('convention-change-requests'),
  ]);
  return rows.filter((row) => row.source_app === 'code-control').map((row) => mapCmChangeRequest(row, catalog));
};
