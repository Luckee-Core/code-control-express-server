import type { DataModelProposalContent } from '../../../model/data-model-proposal';
import type { CanonicalDataClient } from '../../canonical-data-client';
import { getDefaultBranchHead, getFileText, listTreePaths, type GithubRepoRef } from '../../github';
import { checkRenderedFiles, type FileCheckConvention } from '../check-rendered-files';
import type { CodegenRole, CodegenVocabulary, RenderFinding } from '../types';
import type { DispatcherPlan } from '../dispatcher-plan';
import { buildCodegenContext, type CodegenApp } from './build-codegen-context';
import { loadTemplateSource } from './load-template-source';
import { CodegenTemplateError, renderIfMissingPaths, renderMergePaths, renderPreviewHtml, renderWithTemplates, type EngineRenderedFile } from './render-with-templates';
import { resolveTemplateRepo } from './resolve-template-repo';
import type { CodegenKind, CodegenRepoState, TemplateSource } from './types';

/** The target repo at the commit generated code is rendered against. */
export type TargetRepoHead = { ref: GithubRepoRef; base_sha: string };

/** Which template commit to render with (default: the template repo's default branch head). */
export type TemplatePin = { ref: GithubRepoRef; sha: string };

export type RenderForRepoResult = {
  files: EngineRenderedFile[];
  findings: RenderFinding[];
  template: { repo: string; sha: string };
  /** The kind's preview page (manifest `preview`), or null when the template declares none. */
  preview: { html: string; width: number; height: number } | null;
};

/** Resolves the template repo for a role and the commit to use. */
export const resolveTemplatePin = async (client: CanonicalDataClient, role: CodegenRole, pin?: TemplatePin): Promise<TemplatePin> => {
  if (pin) return pin;
  const ref = await resolveTemplateRepo(client, role);
  if (!ref) {
    throw new CodegenTemplateError(`No template repo for role "${role}": set the env var named by repo_roles.template_env_key`);
  }
  const head = await getDefaultBranchHead(ref);
  if (!head.ok) throw new CodegenTemplateError(`${ref.owner}/${ref.repo}: ${head.error}`);
  if (!head.head_sha) throw new CodegenTemplateError(`${ref.owner}/${ref.repo} has no commits`);
  return { ref, sha: head.head_sha };
};

/**
 * Reads what the manifest needs from the target repo: every path (writes vs updates, support
 * files only when missing, migration numbering) and the files it merges into.
 */
export const readCodegenRepoState = async (input: {
  source: TemplateSource;
  kind: CodegenKind;
  role: CodegenRole;
  content: DataModelProposalContent;
  vocabulary: CodegenVocabulary;
  version: number;
  head: TargetRepoHead | null;
  app?: CodegenApp;
  dispatcher?: DispatcherPlan | null;
  /** An update also reads the if_missing files the repo has (regenerated when untouched). */
  update?: boolean;
}): Promise<CodegenRepoState> => {
  if (!input.head) return { paths: new Set(), files: {} };
  const paths = await listTreePaths(input.head.ref, input.head.base_sha);
  const probe = buildCodegenContext({ ...input, state: { paths: null, files: {} } });
  const unique = [
    ...new Set([
      ...renderMergePaths(input.source, input.kind, probe),
      ...(input.update ? renderIfMissingPaths(input.source, input.kind, input.role, buildCodegenContext({ ...input, state: { paths, files: {} } })) : []),
    ]),
  ];
  const contents = await Promise.all(
    unique.map((path) => (paths.has(path) ? getFileText(input.head!.ref, path, input.head!.base_sha) : Promise.resolve(null))),
  );
  return { paths, files: Object.fromEntries(unique.map((path, index) => [path, contents[index]])) };
};

/**
 * Renders one kind for one role with the role's template repo (or a pinned template commit),
 * against the target repo's current state, then runs the file/SQL convention checks.
 */
export const renderForRepo = async (input: {
  client: CanonicalDataClient;
  kind: CodegenKind;
  role: CodegenRole;
  content: DataModelProposalContent;
  vocabulary: CodegenVocabulary;
  version: number;
  checks: FileCheckConvention[];
  head: TargetRepoHead | null;
  template?: TemplatePin;
  app?: CodegenApp;
  dispatcher?: DispatcherPlan | null;
  /** An update: the previously delivered version's tables (renderWithTemplates deletes and unwires what it no longer has). */
  baseline?: { content: DataModelProposalContent; vocabulary: CodegenVocabulary; version: number };
}): Promise<RenderForRepoResult> => {
  const pin = await resolveTemplatePin(input.client, input.role, input.template);
  const source = await loadTemplateSource(pin.ref, pin.sha);
  const state = await readCodegenRepoState({ ...input, source, update: Boolean(input.baseline) });
  const context = buildCodegenContext({ ...input, state });
  const baseline = input.baseline
    ? buildCodegenContext({ ...input, content: input.baseline.content, vocabulary: input.baseline.vocabulary, version: input.baseline.version, state })
    : undefined;
  const rendered = renderWithTemplates({ source, kind: input.kind, role: input.role, context, state, baseline });
  const previewHtml = renderPreviewHtml(source, input.kind, context);
  const previewSpec = source.manifest.kinds[input.kind]?.preview;
  return {
    preview: previewHtml === null ? null : { html: previewHtml, width: previewSpec?.width ?? 1280, height: previewSpec?.height ?? 760 },
    files: rendered.files,
    findings: [...rendered.findings, ...checkRenderedFiles(rendered.files, input.checks)],
    template: { repo: `${pin.ref.owner}/${pin.ref.repo}`, sha: pin.sha },
  };
};
