import type {
  CmCodebaseRole,
  CmConvention,
  CmConventionCodebaseRole,
  CmConventionDomain,
  CmConventionExample,
  CmConventionSource,
  CmConventionTopic,
  CmConventionVocabulary,
  CmConventionVocabularyEntry,
} from '../../../model/conventions-manager';
import { listConventionsManagerRows } from '../list-conventions-manager-rows';
import { mapCmCatalog } from '../map/map-cm-catalog';
import type { ConventionsCatalog } from '../types';

/**
 * Loads the 9 catalog tables from conventions-manager's list endpoints in parallel (one gateway
 * call each) and maps them to code-control's convention types.
 */
export const loadConventionsManagerCatalog = async (): Promise<ConventionsCatalog> => {
  const startedAt = Date.now();
  const [domains, topics, codebaseRoles, conventions, conventionRoles, examples, sources, vocabularies, vocabularyEntries] = await Promise.all([
    listConventionsManagerRows<CmConventionDomain>('convention-domains'),
    listConventionsManagerRows<CmConventionTopic>('convention-topics'),
    listConventionsManagerRows<CmCodebaseRole>('codebase-roles'),
    listConventionsManagerRows<CmConvention>('conventions'),
    listConventionsManagerRows<CmConventionCodebaseRole>('convention-codebase-roles'),
    listConventionsManagerRows<CmConventionExample>('convention-examples'),
    listConventionsManagerRows<CmConventionSource>('convention-sources'),
    listConventionsManagerRows<CmConventionVocabulary>('convention-vocabularies'),
    listConventionsManagerRows<CmConventionVocabularyEntry>('convention-vocabulary-entries'),
  ]);
  const catalog = mapCmCatalog(
    { domains, topics, codebaseRoles, conventions, conventionRoles, examples, sources, vocabularies, vocabularyEntries },
    Date.now(),
  );
  console.log('✅ [conventions-manager-catalog] loaded', {
    conventions: catalog.conventions.length,
    domains: catalog.domains.length,
    examples: catalog.examples.length,
    ms: Date.now() - startedAt,
  });
  return catalog;
};
