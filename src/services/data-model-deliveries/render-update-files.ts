import type { DataModelDeliveryKind } from '../../model/data-model-delivery';
import type { CanonicalDataClient } from '../canonical-data-client';
import type { CodegenRole, RenderForRepoResult } from '../codegen';
import { getFileText } from '../github';
import type { KindBaseline } from './find-kind-baseline';
import { loadDeliveryInputs, type DeliveryInputs } from './load-delivery-inputs';
import type { RepoHead } from './read-repo-render-state';
import { renderDeliveryFiles } from './render-delivery-files';
import type { DeliveryUpdate, UpdateFile } from './types';

/**
 * Renders an update of one kind from the baseline version to `inputs`' version against the repo's
 * default branch: new files, regenerated files that differ from main, files the baseline generated
 * that this version no longer does (delete), and removed tables taken out of wiring files. Files
 * identical to main are dropped, so `files` is exactly what the update PR changes.
 */
export const renderUpdateFiles = async (input: {
  client: CanonicalDataClient;
  kind: DataModelDeliveryKind;
  role: CodegenRole;
  inputs: DeliveryInputs;
  head: RepoHead;
  baseline: KindBaseline;
}): Promise<Omit<RenderForRepoResult, 'files'> & { files: UpdateFile[]; update: DeliveryUpdate }> => {
  const from = await loadDeliveryInputs(input.client, input.baseline.proposal.id, { anyStatus: true });
  const rendered = await renderDeliveryFiles({
    client: input.client,
    kind: input.kind,
    role: input.role,
    inputs: input.inputs,
    head: input.head,
    baseline: { content: from.content, vocabulary: from.vocabulary, version: from.proposal.version },
  });
  const withPrevious = await Promise.all(
    rendered.files.map(async (file): Promise<UpdateFile | null> => {
      if (file.action === 'create') return { ...file, previous_content: null };
      const previous = await getFileText(input.head.ref, file.path, input.head.base_sha);
      if (file.action === 'update' && previous === file.content) return null;
      return { ...file, previous_content: previous };
    }),
  );
  const files = withPrevious.filter((file): file is UpdateFile => file !== null);
  const kept = new Set(input.inputs.content.tables.map((table) => table.name));
  const before = new Set(from.content.tables.map((table) => table.name));
  return {
    ...rendered,
    files,
    findings: rendered.findings.filter((finding) => files.some((file) => file.path === finding.path) || finding.severity === 'error'),
    update: {
      from_proposal_id: from.proposal.id,
      from_version: from.proposal.version,
      to_version: input.inputs.proposal.version,
      added_tables: [...kept].filter((name) => !before.has(name)),
      removed_tables: [...before].filter((name) => !kept.has(name)),
    },
  };
};
