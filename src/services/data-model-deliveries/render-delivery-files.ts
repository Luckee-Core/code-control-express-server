import type { DataModelDeliveryKind } from '../../model/data-model-delivery';
import type { CanonicalDataClient } from '../canonical-data-client';
import type { DataModelProposalContent } from '../../model/data-model-proposal';
import { crudRouteEndpoints, renderForRepo, type CodegenRole, type CodegenVocabulary, type DispatcherPlan, type RenderForRepoResult, type TemplatePin } from '../codegen';
import type { DeliveryInputs } from './load-delivery-inputs';
import type { RepoHead } from './read-repo-render-state';
import { resolveDispatcherPlan } from './resolve-dispatcher-plan';

/**
 * The dispatcher plan a dispatcher-kind render gets (null for other kinds), resolved once per inputs.
 * It exposes the storage trio plus every table's generated API routes (express ADR 015).
 */
export const resolveDeliveryDispatcher = async (
  client: CanonicalDataClient,
  kind: DataModelDeliveryKind,
  inputs: DeliveryInputs,
): Promise<DispatcherPlan | null> => {
  if (kind !== 'dispatcher') return null;
  if (!inputs.dispatcher) inputs.dispatcher = await resolveDispatcherPlan(client, inputs.proposal.software_system_id);
  return {
    ...inputs.dispatcher,
    endpoints: [
      ...inputs.dispatcher.endpoints.filter((endpoint) => !endpoint.path.startsWith('/api/data/')),
      ...crudRouteEndpoints(inputs.dispatcher.project_id, inputs.dispatcher.service_ids.api, inputs.content.tables),
    ],
  };
};

/**
 * Renders one delivery kind for one role against the repo's default branch with the role's
 * template repo (codegen/ at its default branch head, or a pinned commit) and runs the
 * convention checks: model = migrations + src/model; crud = data-access layer; layout = web app
 * shell (sidebar, breadcrumbs, routes); dispatcher = the project dispatcher plan's files.
 */
export const renderDeliveryFiles = async (input: {
  client: CanonicalDataClient;
  kind: DataModelDeliveryKind;
  role: CodegenRole;
  inputs: DeliveryInputs;
  head: RepoHead;
  template?: TemplatePin;
  /** An update: the version last delivered for this kind (deletes and unwiring of what it no longer has). */
  baseline?: { content: DataModelProposalContent; vocabulary: CodegenVocabulary; version: number };
}): Promise<RenderForRepoResult> => {
  if (input.kind === 'change') {
    throw new Error('Change deliveries are not rendered from templates (data-model-changes builds their files)');
  }
  return renderForRepo({
    client: input.client,
    kind: input.kind,
    role: input.role,
    content: input.inputs.content,
    vocabulary: input.inputs.vocabulary,
    version: input.inputs.proposal.version,
    checks: input.inputs.checks,
    head: { ref: input.head.ref, base_sha: input.head.base_sha },
    template: input.template,
    app: input.inputs.app,
    dispatcher: await resolveDeliveryDispatcher(input.client, input.kind, input.inputs),
    baseline: input.baseline,
  });
};
