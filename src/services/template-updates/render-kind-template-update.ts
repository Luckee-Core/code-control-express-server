import type { DataModelDelivery } from '../../model/data-model-delivery';
import type { CanonicalDataClient } from '../canonical-data-client';
import { buildCodegenContext, CodegenTemplateError, loadTemplateSource, renderTemplateContents, type CodegenRole, type TemplatePin } from '../codegen';
import { hasHandWrittenCrud } from '../data-model-deliveries/has-hand-written-crud';
import { loadDeliveryInputs } from '../data-model-deliveries/load-delivery-inputs';
import type { RepoHead } from '../data-model-deliveries/read-repo-render-state';
import { resolveDeliveryDispatcher } from '../data-model-deliveries/render-delivery-files';
import { compareCommitLog, getFileText } from '../github';
import { changedTemplatePaths, classifyTemplateFiles } from './classify-template-files';
import type { TemplateBaseline } from './find-template-baselines';
import type { TemplateUpdateKind } from './types';

const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * One kind's template update in one repo: renders the baseline delivery's data-model version with
 * the templates at the delivery's template commit and at the template head (`target`), and
 * classifies each file whose render changed against the repo's default branch (ADR 017).
 * Problems that only concern this kind come back as status unavailable, not thrown.
 */
export const renderKindTemplateUpdate = async (input: {
  client: CanonicalDataClient;
  baseline: TemplateBaseline;
  history: DataModelDelivery[];
  head: RepoHead;
  /** Every path on the repo's default branch (page context: which pages exist). */
  paths: Set<string>;
  /** The role's template repo and its default-branch head. */
  target: TemplatePin;
}): Promise<TemplateUpdateKind> => {
  const { delivery, kind, proposal } = input.baseline;
  const role = delivery.role as CodegenRole;
  const targetRepo = `${input.target.ref.owner}/${input.target.ref.repo}`;
  const result: TemplateUpdateKind = {
    kind,
    role,
    status: 'unavailable',
    reason: null,
    delivery_id: delivery.id,
    proposal_id: delivery.proposal_id,
    version: proposal?.version ?? null,
    template_repo: delivery.template_repo,
    baseline_sha: delivery.template_sha,
    target_sha: input.target.sha,
    commits: [],
    files: [],
    findings: [],
    not_handled: [],
  };
  const unavailable = (reason: string): TemplateUpdateKind => ({ ...result, status: 'unavailable', reason });

  if (kind === 'change') return unavailable('Change PRs are not rendered from templates.');
  if (process.env.CODEGEN_TEMPLATES_DIR?.trim()) {
    return unavailable('CODEGEN_TEMPLATES_DIR is set: templates are read from one local checkout, so two template commits cannot be compared.');
  }
  if (kind === 'crud' && hasHandWrittenCrud(input.history)) {
    return unavailable('Hand-written (imported) data access: Data model changes keep it current, not templates (ADR 016).');
  }
  if (!proposal?.proposal) return unavailable('The data-model version this kind was delivered from no longer exists.');
  if (delivery.delivery_source !== 'pr' || !delivery.template_sha || !delivery.template_repo) {
    const how = delivery.delivery_source === 'import' ? 'recorded by Import current data model' : delivery.delivery_source === 'change' ? 'written by a data model change' : 'delivered before Code Control recorded template commits';
    return unavailable(`v${proposal.version} was ${how}, so there is no template commit to start from.`);
  }
  if (delivery.template_repo !== targetRepo) {
    return unavailable(`Delivered with ${delivery.template_repo}, but the ${role} template is now ${targetRepo}.`);
  }

  try {
    const compare = await compareCommitLog(input.target.ref, delivery.template_sha, input.target.sha);
    result.commits = compare.commits.map((commit) => ({ sha: commit.sha, title: commit.title, author: commit.author, date: commit.date, html_url: commit.html_url }));
    if (compare.status === 'identical') return { ...result, status: 'up_to_date' };
    if (compare.status === 'behind') {
      return unavailable(`The delivery's template commit ${delivery.template_sha.slice(0, 7)} is newer than the template's default branch.`);
    }

    const inputs = await loadDeliveryInputs(input.client, delivery.proposal_id, { anyStatus: true });
    const dispatcher = await resolveDeliveryDispatcher(input.client, kind, inputs);
    const context = buildCodegenContext({
      role,
      kind,
      content: inputs.content,
      vocabulary: inputs.vocabulary,
      version: inputs.proposal.version,
      state: { paths: input.paths, files: {} },
      app: inputs.app,
      dispatcher,
    });
    const [baselineSource, targetSource] = await Promise.all([
      loadTemplateSource(input.target.ref, delivery.template_sha),
      loadTemplateSource(input.target.ref, input.target.sha),
    ]);
    const baselineContents = renderTemplateContents({ source: baselineSource, kind, role, context });
    const targetContents = renderTemplateContents({ source: targetSource, kind, role, context });
    const changed = changedTemplatePaths(baselineContents, targetContents);
    const current = new Map<string, string | null>(
      await Promise.all(
        changed.map(async (path): Promise<[string, string | null]> => [
          path,
          input.paths.has(path) ? await getFileText(input.head.ref, path, input.head.base_sha) : null,
        ]),
      ),
    );
    const classified = classifyTemplateFiles({ kind, baseline: baselineContents, target: targetContents, current });
    return {
      ...result,
      status: 'update',
      reason: compare.status === 'diverged' ? 'The template history diverged from the delivery commit (force-push?): compared from their common ancestor.' : null,
      files: classified.files.map((file) => ({ kind, role, ...file })),
      findings: classified.findings,
      not_handled: classified.not_handled,
    };
  } catch (error) {
    const message = error instanceof CodegenTemplateError ? `Template render failed: ${error.message}` : errorMessage(error);
    console.warn('⚠️ [template-updates] Kind failed', { repo: input.head.full_name, kind, error: message });
    return unavailable(message);
  }
};
