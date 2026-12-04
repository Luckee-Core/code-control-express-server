import type {
  ConventionChange,
  ConventionChangeSourceType,
  ConventionChangeStatus,
  ConventionChangeType,
  ConventionChangeVerdict,
  ProposedConventionChangeInput,
} from '../../../model/convention-change';
import type { CmConventionChangeRequest, CmConventionChangeRequestKind } from '../../../model/conventions-manager';
import type { ConventionsCatalog } from '../types';

/** code-control change_type → conventions-manager change request kind (types with no kind become `refine`). */
const KIND_BY_CHANGE_TYPE: Partial<Record<ConventionChangeType, CmConventionChangeRequestKind>> = {
  create: 'new_convention',
  refine: 'refine',
  deprecate: 'deprecate',
  severity_change: 'change_severity',
  role_change: 'change_roles',
  example_add: 'add_example',
  example_update: 'change_example',
};

const CHANGE_TYPE_BY_KIND: Record<CmConventionChangeRequestKind, ConventionChangeType> = {
  new_convention: 'create',
  refine: 'refine',
  deprecate: 'deprecate',
  change_severity: 'severity_change',
  change_roles: 'role_change',
  add_example: 'example_add',
  change_example: 'example_update',
};

/** conventions-manager request status → code-control proposal status. An accepted request's applied edit is its own ledger row. */
const STATUS_BY_REQUEST_STATUS: Record<CmConventionChangeRequest['status'], ConventionChangeStatus> = {
  pending: 'proposed',
  in_review: 'proposed',
  accepted: 'superseded',
  rejected: 'rejected',
  superseded: 'superseded',
  withdrawn: 'rejected',
};

/** The full code-control proposal, kept in evidence_json so it round-trips exactly. */
export type CodeControlProposalEvidence = {
  code_control_proposal: {
    change_type: ConventionChangeType;
    convention_id: string | null;
    before: Record<string, unknown> | null;
    after: Record<string, unknown> | null;
    reason: string;
    verdict: ConventionChangeVerdict | null;
    cited_key: string | null;
    source_type: ConventionChangeSourceType;
  };
};

const stringOrNull = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? value : null);
const SEVERITIES = new Set(['must', 'should', 'avoid', 'never']);

/** A code-control proposal → the POST body for conventions-manager's convention-change-requests. */
export const toCmChangeRequestBody = (proposal: ProposedConventionChangeInput, catalog: ConventionsCatalog): Record<string, unknown> => {
  const domainId = catalog.domainIdByKey.get(proposal.domain_key);
  if (!domainId) throw new Error(`Unknown convention domain: ${proposal.domain_key}`);
  const after = proposal.after ?? {};
  const severity = stringOrNull(after.severity);
  const evidence: CodeControlProposalEvidence = {
    code_control_proposal: {
      change_type: proposal.change_type,
      convention_id: proposal.convention_id,
      before: proposal.before,
      after: proposal.after,
      reason: proposal.reason,
      verdict: proposal.verdict,
      cited_key: proposal.cited_key,
      source_type: proposal.source_type,
    },
  };
  return {
    source_app: 'code-control',
    source_record_external_id: proposal.source_id,
    kind: KIND_BY_CHANGE_TYPE[proposal.change_type] ?? 'refine',
    cited_convention_key: proposal.convention_key || null,
    convention_domain_id: domainId,
    codebase_role_keys: proposal.role_keys,
    proposed_title: stringOrNull(after.title),
    proposed_statement: stringOrNull(after.statement),
    proposed_rationale: stringOrNull(after.rationale),
    proposed_severity: severity && SEVERITIES.has(severity) ? severity : null,
    evidence_json: evidence,
    agent_verdict: proposal.verdict,
    agent_reasoning: proposal.reason || null,
    compared_convention_keys: proposal.cited_key ? [proposal.cited_key] : [],
    agent_reviewed_at: new Date().toISOString(),
  };
};

/**
 * A conventions-manager change request → code-control's ConventionChange in proposal form, so the
 * convention agent's dedupe check and run views read it as before.
 */
export const mapCmChangeRequest = (row: CmConventionChangeRequest, catalog: ConventionsCatalog): ConventionChange => {
  const evidence = !Array.isArray(row.evidence_json) ? (row.evidence_json as Partial<CodeControlProposalEvidence>).code_control_proposal : undefined;
  const conventionKey = row.cited_convention_key ?? '';
  const byKey = catalog.conventions.find((convention) => convention.key === conventionKey);
  return {
    id: row.id,
    convention_id: evidence?.convention_id ?? byKey?.id ?? null,
    convention_key: conventionKey,
    domain_key: catalog.domainKeyById.get(row.convention_domain_id) ?? row.convention_domain_id,
    role_keys: row.codebase_role_keys ?? [],
    change_type: evidence?.change_type ?? CHANGE_TYPE_BY_KIND[row.kind],
    changed_fields: [],
    before: evidence?.before ?? null,
    after: evidence?.after ?? null,
    reason: evidence?.reason ?? row.agent_reasoning ?? '',
    source_type: evidence?.source_type ?? 'convention_agent',
    source_id: row.source_record_external_id,
    status: STATUS_BY_REQUEST_STATUS[row.status] ?? 'proposed',
    verdict: evidence?.verdict ?? row.agent_verdict,
    cited_key: evidence?.cited_key ?? row.compared_convention_keys?.[0] ?? null,
    applied_at: null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
};
