import type { CodegenRole } from '../types';
import type { CodegenContext } from './build-codegen-context';
import { renderWithTemplates } from './render-with-templates';
import type { CodegenKind, ManifestFile, TemplateSource } from './types';

/** One generated file as a template set renders it, whatever the repo has. */
export type TemplateContentFile = { content: string; manifest_id: string; mode: ManifestFile['mode']; template: string | null };

export type TemplateContents = {
  /** Output path → content of every write and if_missing file the kind renders for the role. */
  files: Map<string, TemplateContentFile>;
  /** Merge entries by id → a signature of the entry (its steps and create template), to tell whether the template changed them. */
  merges: Map<string, { path: string; signature: string }>;
};

/**
 * Renders a kind's write and if_missing files for one role as if the repo had none of them, so two
 * template commits can be compared file by file (template updates). Merge entries edit existing
 * files and are not rendered: they come back as signatures only. A kind the manifest does not
 * declare (e.g. added to the template later) renders nothing.
 */
export const renderTemplateContents = (input: {
  source: TemplateSource;
  kind: CodegenKind;
  role: CodegenRole;
  context: CodegenContext;
}): TemplateContents => {
  const entries = (input.source.manifest.kinds[input.kind]?.files ?? []).filter((entry) => !entry.roles || entry.roles.includes(input.role));
  const merges = new Map<string, { path: string; signature: string }>();
  for (const entry of entries) {
    if (entry.mode !== 'merge') continue;
    const createTemplate = entry.merge?.create_template ? input.source.files.get(entry.merge.create_template) ?? '' : '';
    merges.set(entry.id, { path: entry.path, signature: JSON.stringify({ entry, createTemplate }) });
  }
  const generated = entries.filter((entry) => entry.mode !== 'merge');
  const files = new Map<string, TemplateContentFile>();
  if (generated.length === 0) return { files, merges };
  const source: TemplateSource = {
    ...input.source,
    manifest: { ...input.source.manifest, kinds: { [input.kind]: { files: generated } } },
  };
  const byId = new Map(generated.map((entry) => [entry.id, entry]));
  const rendered = renderWithTemplates({ source, kind: input.kind, role: input.role, context: input.context, state: { paths: new Set(), files: {} } });
  for (const file of rendered.files) {
    const entry = byId.get(file.manifest_id);
    files.set(file.path, { content: file.content, manifest_id: file.manifest_id, mode: entry?.mode ?? 'write', template: file.template });
  }
  return { files, merges };
};
