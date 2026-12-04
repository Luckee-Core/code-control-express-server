export type ConventionsManagerGatewayConfig = {
  /** Main gateway origin (`http://host:3010`), no project segment. */
  gatewayUrl: string;
  /** Gateway project id for conventions-manager (`conventions-manager`). */
  gatewayProjectId: string;
  /** Main gateway DISPATCHER_GATE_SECRET, sent as x-dispatcher-gate-secret. */
  gateSecret: string;
};

/** Where code-control reads (and, in local mode, writes) conventions. */
export type ConventionsSource = 'conventions-manager' | 'local';

export type ConventionsManagerJsonEnvelope<T> = {
  success: boolean;
  data?: T;
  error?: string;
};

export type ConventionsManagerFetchResult<T> = { ok: true; data: T } | { ok: false; error: string; httpStatus: number };

/** Query string values for list endpoints (undefined/null are skipped). */
export type ConventionsManagerQuery = Record<string, string | number | boolean | null | undefined>;

/**
 * conventions-manager's convention catalog, mapped to code-control's key-based types and sorted
 * like code-control storage's list queries, plus the id↔key indexes the mappers need.
 */
export type ConventionsCatalog = {
  loadedAt: number;
  domains: import('../../model/convention-domain').ConventionDomain[];
  topics: import('../../model/convention-topic').ConventionTopic[];
  /** Every convention, in listConventions order (domain_key, topic sort_order, sort_order, key). */
  conventions: import('../../model/convention').Convention[];
  conventionById: Map<string, import('../../model/convention').Convention>;
  /** Convention–role links, in (convention_id, role_key) order. */
  roles: import('../../model/convention-role').ConventionRole[];
  /** Examples, in (convention_id, kind, sort_order, title) order. */
  examples: import('../../model/convention-example').ConventionExample[];
  /** Sources, in (convention_id, repo, adr_path) order. */
  sources: import('../../model/convention-source').ConventionSource[];
  columnTypes: import('../../model/column-type').ColumnType[];
  standardColumns: import('../../model/standard-column').StandardColumn[];
  lifecycleOptions: import('../../model/lifecycle-option').LifecycleOption[];
  tableArchetypes: import('../../model/table-archetype').TableArchetype[];
  /** conventions-manager id ↔ key indexes. */
  domainKeyById: Map<string, string>;
  domainIdByKey: Map<string, string>;
  topicKeyById: Map<string, string>;
  roleKeyById: Map<string, string>;
  roleIdByKey: Map<string, string>;
};

/** The raw conventions-manager rows the catalog is built from. */
export type ConventionsCatalogRows = {
  domains: import('../../model/conventions-manager').CmConventionDomain[];
  topics: import('../../model/conventions-manager').CmConventionTopic[];
  codebaseRoles: import('../../model/conventions-manager').CmCodebaseRole[];
  conventions: import('../../model/conventions-manager').CmConvention[];
  conventionRoles: import('../../model/conventions-manager').CmConventionCodebaseRole[];
  examples: import('../../model/conventions-manager').CmConventionExample[];
  sources: import('../../model/conventions-manager').CmConventionSource[];
  vocabularies: import('../../model/conventions-manager').CmConventionVocabulary[];
  vocabularyEntries: import('../../model/conventions-manager').CmConventionVocabularyEntry[];
};
