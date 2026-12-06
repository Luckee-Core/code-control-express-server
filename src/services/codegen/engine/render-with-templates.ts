import { Eta } from 'eta';
import type { CodegenRole, RenderedFile, RenderFinding } from '../types';
import { applyMerge } from './apply-merge';
import { applyUnmerge } from './apply-unmerge';
import { itemContext, type CodegenContext, type CodegenItemContext } from './build-codegen-context';
import type { CodegenKind, CodegenRepoState, ManifestFile, ManifestMerge, TemplateSource } from './types';

/** A rendered file plus the manifest entry that produced it. */
export type EngineRenderedFile = RenderedFile & { manifest_id: string; template: string | null; convention_keys: string[] };

export type EngineRenderResult = { files: EngineRenderedFile[]; findings: RenderFinding[] };

/** Thrown when the template repo has no usable codegen for a role/kind, or a template fails to render. */
export class CodegenTemplateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CodegenTemplateError';
  }
}

const createEta = (): Eta => new Eta({ autoEscape: false, autoTrim: false, useWith: false, cache: true });

/**
 * Output paths of a kind's merge entries (the existing files the render needs to read).
 * Merge paths are rendered with the base context, so they never depend on repo state.
 */
export const renderMergePaths = (source: TemplateSource, kind: CodegenKind, context: CodegenContext): string[] => {
  const eta = createEta();
  const render = (entry: ManifestFile, data: object): string => {
    try {
      return eta.renderString(entry.path, data);
    } catch (error) {
      throw new CodegenTemplateError(`${source.repo} ${entry.id} path: ${error instanceof Error ? error.message : error}`);
    }
  };
  const paths = (source.manifest.kinds[kind]?.files ?? [])
    .filter((entry) => entry.mode === 'merge')
    .flatMap((entry) =>
      entry.each === 'table'
        ? context.tables.map((crud, index) => render(entry, itemContext(context, crud, index)))
        : [render(entry, context)],
    );
  return [...new Set(paths)];
};

/**
 * Output paths of a kind's if_missing entries for one role. An update reads the ones the repo has, to
 * regenerate those still exactly as the previous version generated them.
 */
export const renderIfMissingPaths = (source: TemplateSource, kind: CodegenKind, role: CodegenRole, context: CodegenContext): string[] => {
  const eta = createEta();
  const paths = new Set<string>();
  for (const entry of source.manifest.kinds[kind]?.files ?? []) {
    if (entry.mode !== 'if_missing' || (entry.roles && !entry.roles.includes(role))) continue;
    forEachItem(entry, context, (data) => {
      try {
        if (entry.skip_if && eta.renderString(entry.skip_if, data).trim() === 'true') return;
        paths.add(eta.renderString(entry.path, data));
      } catch (error) {
        throw new CodegenTemplateError(`${source.repo} ${entry.id} path: ${error instanceof Error ? error.message : error}`);
      }
    });
  }
  return [...paths];
};

/**
 * The kind's preview page rendered with the base context, or null when the manifest declares none.
 */
export const renderPreviewHtml = (source: TemplateSource, kind: CodegenKind, context: CodegenContext): string | null => {
  const preview = source.manifest.kinds[kind]?.preview;
  if (!preview) return null;
  const text = source.files.get(preview.template);
  if (text === undefined) throw new CodegenTemplateError(`${source.repo} is missing codegen/${preview.template} (${kind} preview)`);
  try {
    return createEta().renderString(text, context);
  } catch (error) {
    throw new CodegenTemplateError(`${source.repo}@${source.sha.slice(0, 7)} ${kind} preview: ${error instanceof Error ? error.message : error}`);
  }
};

/**
 * Calls `visit` once per item a write / if_missing entry renders for (each = once, table,
 * operation, column, field, tab), with that item's template data and a label for errors.
 */
export const forEachItem = (entry: ManifestFile, context: CodegenContext, visit: (data: object, where: string) => void): void => {
  if (entry.each === 'once') {
    visit(context, entry.id);
    return;
  }
  context.tables.forEach((crud, index) => {
    if (entry.each === 'table') {
      visit(itemContext(context, crud, index), `${entry.id} (${crud.names.table})`);
      return;
    }
    if (entry.each === 'field' || entry.each === 'tab') {
      const detail = context.pages[index].detail;
      if (entry.each === 'field') {
        for (const column of detail.form_fields) {
          visit(itemContext(context, crud, index, undefined, column), `${entry.id} (${crud.names.table}.${column.name})`);
        }
      } else {
        for (const tab of detail.tabs) {
          visit({ ...itemContext(context, crud, index), tab }, `${entry.id} (${crud.names.table} tab ${tab.key})`);
        }
      }
      return;
    }
    if (entry.each === 'column') {
      const list = context.pages[index].list;
      const columns = [...list.columns, ...list.enum_filters, ...list.boolean_filters];
      const unique = columns.filter((column, at) => columns.findIndex((other) => other.name === column.name) === at);
      for (const column of unique) {
        visit(itemContext(context, crud, index, undefined, column), `${entry.id} (${crud.names.table}.${column.name})`);
      }
      return;
    }
    for (const op of crud.operations) {
      if (entry.operation_kinds && !entry.operation_kinds.includes(op.kind)) continue;
      visit(itemContext(context, crud, index, op), `${entry.id} (${crud.names.table}.${op.name})`);
    }
  });
};

/**
 * Renders one kind (model | crud) for one role from a template source: every manifest entry is
 * rendered per its `each`, written / written-if-missing / merged into the repo's existing file.
 * Merges that can't find their anchor come back as error findings instead of guessed edits.
 */
export const renderWithTemplates = (input: {
  source: TemplateSource;
  kind: CodegenKind;
  role: CodegenRole;
  context: CodegenContext;
  state: CodegenRepoState;
  /**
   * The context of the version last delivered for this kind (an update): files it generated that this
   * version no longer does are deleted, and its removed tables are taken out of merge-mode files.
   */
  baseline?: CodegenContext;
}): EngineRenderResult => {
  const { source, kind, role, context, state } = input;
  const entries = source.manifest.kinds[kind]?.files;
  if (!entries) {
    throw new CodegenTemplateError(`${source.repo} codegen/manifest.json has no "${kind}" templates`);
  }

  const eta = createEta();
  const compiled = new Map<string, string>();
  const named = (template: string): string => {
    let name = compiled.get(template);
    if (!name) {
      name = `@t${compiled.size}`;
      eta.loadTemplate(name, template);
      compiled.set(template, name);
    }
    return name;
  };
  const renderString = (template: string, data: object, where: string): string => {
    try {
      return eta.render(named(template), data);
    } catch (error) {
      throw new CodegenTemplateError(`${source.repo}@${source.sha.slice(0, 7)} ${where}: ${error instanceof Error ? error.message : error}`);
    }
  };
  const templateText = (entry: ManifestFile, path: string | undefined): string => {
    if (!path) throw new CodegenTemplateError(`${source.repo} manifest entry ${entry.id} has no template`);
    const text = source.files.get(path);
    if (text === undefined) throw new CodegenTemplateError(`${source.repo} is missing codegen/${path} (manifest entry ${entry.id})`);
    return text;
  };

  const files: EngineRenderedFile[] = [];
  const findings: RenderFinding[] = [];
  const seen = new Map<string, number>();
  const exists = (path: string): boolean =>
    state.paths ? state.paths.has(path) : state.files[path] !== undefined && state.files[path] !== null;

  const push = (entry: ManifestFile, path: string, content: string, action: RenderedFile['action']) => {
    const file: EngineRenderedFile = {
      role,
      path,
      content,
      action,
      manifest_id: entry.id,
      template: entry.template ?? entry.merge?.create_template ?? null,
      convention_keys: entry.convention_keys ?? [],
    };
    const previous = seen.get(path);
    if (previous === undefined) {
      seen.set(path, files.length);
      files.push(file);
    } else {
      files[previous] = file; // later entries win (e.g. a merge after a create)
    }
  };

  /**
   * One merge into one file. `data` is the base context (each = once) or a table's item context
   * (each = table: the merge covers that table only, as scope once).
   */
  const runMerge = (entry: ManifestFile, merge: ManifestMerge, data: CodegenContext | CodegenItemContext, where: string): void => {
    if (entry.skip_if && renderString(entry.skip_if, data, `${entry.id} skip_if`).trim() === 'true') return;
    const path = renderString(entry.path, data, `${entry.id} path`);
    const existing = state.files[path] ?? null;
    const findingFor = (message: string) =>
      findings.push({
        severity: 'error',
        role,
        path,
        message: `${message}. Wire it by hand.`,
        convention_key: entry.error_convention_key ?? 'codegen.wiring',
      });

    if (existing === null) {
      if (merge.on_missing_file === 'skip') return;
      if (merge.on_missing_file === 'error') {
        findingFor(merge.missing_file_error ?? `${path} not found`);
        return;
      }
      if (merge.on_missing_file === 'create') {
        const template = templateText(entry, merge.create_template);
        push(entry, path, renderString(template, data, where), 'create');
        return;
      }
    }

    const perTable = 'crud' in data;
    const outcome = applyMerge({
      merge: perTable ? { ...merge, scope: 'once' } : merge,
      existing: existing ?? '',
      tableCount: context.tables.length,
      render: (template, tableIndex, extra) =>
        renderString(
          template,
          {
            ...(tableIndex === null || perTable ? data : itemContext(context, context.tables[tableIndex], tableIndex)),
            ...(extra ?? {}),
          },
          `${where} merge`,
        ),
    });
    if ('error' in outcome) findingFor(outcome.error);
    if ('content' in outcome) push(entry, path, outcome.content, existing === null ? 'create' : 'update');
  };

  for (const entry of entries) {
    if (entry.roles && !entry.roles.includes(role)) continue;
    if (entry.mode === 'merge') {
      const merge = entry.merge;
      if (!merge) throw new CodegenTemplateError(`${source.repo} manifest entry ${entry.id} has mode merge but no merge spec`);
      if (entry.each === 'table') {
        context.tables.forEach((crud, index) => runMerge(entry, merge, itemContext(context, crud, index), `${entry.id} (${crud.names.table})`));
      } else {
        runMerge(entry, merge, context, entry.id);
      }
      continue;
    }

    const template = templateText(entry, entry.template);
    const render = (data: object, where: string): void => {
      if (entry.skip_if && renderString(entry.skip_if, data, `${entry.id} skip_if`).trim() === 'true') return;
      const path = renderString(entry.path, data, `${entry.id} path`);
      if (entry.mode === 'if_missing' && exists(path)) return;
      const content = entry.raw ? template : renderString(template, data, where);
      if (entry.skip_if_empty && content.trim() === '') return;
      push(entry, path, content, exists(path) ? 'update' : 'create');
    };

    forEachItem(entry, context, render);
  }

  if (input.baseline) {
    const baseline = input.baseline;
    /** Every path an entry generates for a context, whatever the repo has (merge files per table included). */
    const ownedPaths = (data: CodegenContext): Map<string, ManifestFile> => {
      const owned = new Map<string, ManifestFile>();
      for (const entry of entries) {
        if (entry.roles && !entry.roles.includes(role)) continue;
        if (entry.mode === 'merge' && entry.each !== 'table') continue;
        const visit = (item: object) => {
          if (entry.skip_if && renderString(entry.skip_if, item, `${entry.id} skip_if`).trim() === 'true') return;
          owned.set(renderString(entry.path, item, `${entry.id} path`), entry);
        };
        if (entry.mode === 'merge') data.tables.forEach((crud, index) => visit(itemContext(data, crud, index)));
        else forEachItem(entry, data, visit);
      }
      return owned;
    };
    const current = ownedPaths(context);
    for (const [path, entry] of ownedPaths(baseline)) {
      if (current.has(path) || seen.has(path) || !exists(path)) continue;
      push(entry, path, '', 'delete');
    }

    // if_missing files are written once and then belong to the repo. One the repo still has exactly as the
    // previous version generated it is regenerated when this version renders it differently; an edited one
    // only gets a warning.
    const renderedContents = (data: CodegenContext): Map<string, string> => {
      const contents = new Map<string, string>();
      for (const entry of entries) {
        if (entry.mode !== 'if_missing' || (entry.roles && !entry.roles.includes(role))) continue;
        const template = templateText(entry, entry.template);
        forEachItem(entry, data, (item, where) => {
          if (entry.skip_if && renderString(entry.skip_if, item, `${entry.id} skip_if`).trim() === 'true') return;
          contents.set(renderString(entry.path, item, `${entry.id} path`), entry.raw ? template : renderString(template, item, where));
        });
      }
      return contents;
    };
    const before = renderedContents(baseline);
    for (const [path, next] of renderedContents(context)) {
      const entry = current.get(path);
      const now = state.files[path];
      const previous = before.get(path);
      if (!entry || seen.has(path) || !exists(path) || typeof now !== 'string' || now === next) continue;
      if (previous === undefined || previous === next) continue;
      if (now === previous) {
        push(entry, path, next, 'update');
      } else {
        findings.push({
          severity: 'warning',
          role,
          path,
          message: 'This file was edited after it was generated, and the new data model renders it differently. Update it by hand.',
          convention_key: entry.error_convention_key ?? 'codegen.wiring',
        });
      }
    }

    const keptNames = new Set(context.tables.map((crud) => crud.names.table));
    const removed = baseline.tables.flatMap((crud, index) => (keptNames.has(crud.names.table) ? [] : [index]));
    if (removed.length > 0) {
      for (const entry of entries) {
        if (entry.mode !== 'merge' || entry.each === 'table' || !entry.merge || entry.merge.scope !== 'tables') continue;
        if (entry.roles && !entry.roles.includes(role)) continue;
        const path = renderString(entry.path, context, `${entry.id} path`);
        const at = seen.get(path);
        const text = at === undefined ? state.files[path] ?? null : files[at].content;
        if (text === null || (at !== undefined && files[at].action === 'delete')) continue;
        const outcome = applyUnmerge({
          merge: entry.merge,
          existing: text,
          removed,
          renderRemoved: (template, index, extra) =>
            renderString(template, { ...itemContext(baseline, baseline.tables[index], index), ...(extra ?? {}) }, `${entry.id} unmerge`),
          renderKept: (template) =>
            context.tables.map((crud, index) => renderString(template, itemContext(context, crud, index), `${entry.id} unmerge`)),
        });
        for (const line of outcome.unresolved) {
          findings.push({
            severity: 'warning',
            role,
            path,
            message: `Could not take out the wiring for a removed table (${line.slice(0, 120)}). Remove it by hand.`,
            convention_key: entry.error_convention_key ?? 'codegen.wiring',
          });
        }
        if ('content' in outcome) push(entry, path, outcome.content, at === undefined ? 'update' : files[at].action);
      }
    }
  }

  return { files, findings };
};
