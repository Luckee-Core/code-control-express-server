import type { ManifestMerge, ManifestMergeStep } from './types';

/** Renders an Eta string for one removed table (index into the baseline's tables). */
export type RemovedRenderer = (template: string, tableIndex: number, extra?: Record<string, unknown>) => string;

/** Renders an Eta string for every table the new version still has (lines they need stay). */
export type KeptRenderer = (template: string) => string[];

export type UnmergeOutcome = { content: string; unresolved: string[] } | { unchanged: true; unresolved: string[] };

const listItems = (raw: string, format: 'inline' | 'lines'): string[] =>
  format === 'inline'
    ? raw.split(',').map((item) => item.trim()).filter(Boolean)
    : Array.from(raw.matchAll(/'([^']+)'|"([^"]+)"/g)).map((item) => item[1] ?? item[2]);

/**
 * Removes one inserted line (or block) when it stands on its own lines: at the start of the file or
 * after a newline, and followed by a newline or the end. Null when it is not there that way.
 */
export const removeWholeLines = (content: string, text: string): string | null => {
  const body = text.replace(/\n+$/, '');
  if (!body) return content;
  let from = 0;
  for (let at = content.indexOf(body, from); at !== -1; at = content.indexOf(body, from)) {
    const end = at + body.length;
    const startsLine = at === 0 || content[at - 1] === '\n';
    const endsLine = end === content.length || content[end] === '\n';
    if (startsLine && endsLine) {
      return content.slice(0, at) + content.slice(end === content.length ? end : end + 1);
    }
    from = at + 1;
  }
  return null;
};

/**
 * Takes removed tables back out of a merge-mode file (the reverse of applyMerge): the lines,
 * imports and list items each step added for them. A line a kept table also renders stays
 * (e.g. a shared import). Text that is not where the step put it (hand-edited) is left and
 * reported in `unresolved`. Once-only steps (insert_before_line_containing, replace) are not
 * per table and stay.
 */
export const applyUnmerge = (input: {
  merge: ManifestMerge;
  existing: string;
  removed: number[];
  renderRemoved: RemovedRenderer;
  renderKept: KeptRenderer;
}): UnmergeOutcome => {
  const { merge, existing, renderRemoved, renderKept } = input;
  const unresolved: string[] = [];
  const skipIf = merge.skip_table_if;
  const removed = skipIf ? input.removed.filter((index) => renderRemoved(skipIf, index).trim() !== 'true') : input.removed;
  if (removed.length === 0) return { unchanged: true, unresolved };

  let content = existing;
  const dropLines = (template: string) => {
    const kept = new Set(renderKept(template));
    for (const line of new Set(removed.map((index) => renderRemoved(template, index)))) {
      if (kept.has(line) || !content.includes(line.replace(/\n+$/, ''))) continue;
      const next = removeWholeLines(content, line);
      if (next === null) unresolved.push(line.trim());
      else content = next;
    }
  };

  for (const step of merge.steps as ManifestMergeStep[]) {
    switch (step.op) {
      case 'add_imports':
      case 'insert_before_last':
      case 'append_lines':
        dropLines(step.line);
        break;
      case 'insert_after_regex': {
        // Inserted with no separator: the rendered text usually carries its own newline.
        const kept = new Set(renderKept(step.line));
        for (const text of new Set(removed.map((index) => renderRemoved(step.line, index)))) {
          if (kept.has(text) || !text.trim()) continue;
          const at = content.indexOf(text);
          if (at === -1) {
            if (content.includes(text.trim())) unresolved.push(text.trim());
            continue;
          }
          content = content.slice(0, at) + content.slice(at + text.length);
        }
        break;
      }
      case 'rewrite_list': {
        const match = new RegExp(step.pattern).exec(content);
        if (!match) break;
        const kept = new Set(renderKept(step.item));
        const gone = new Set(removed.map((index) => renderRemoved(step.item, index)).filter((item) => !kept.has(item)));
        const listed = listItems(match[2], step.format);
        const items = listed.filter((item) => !gone.has(item));
        if (items.length === listed.length) break;
        if (step.format === 'inline') {
          content = content.slice(0, match.index) + `${match[1]}${items.join(', ')}${match[3]}` + content.slice(match.index + match[0].length);
          break;
        }
        // One item per line: drop the line that quotes the item, inside the matched list only.
        let list = match[0];
        for (const item of listed.filter((candidate) => gone.has(candidate))) {
          const line = list.split('\n').find((candidate) => candidate.includes(`'${item}'`) || candidate.includes(`"${item}"`));
          const next = line === undefined ? null : removeWholeLines(list, line);
          if (next === null) unresolved.push(item);
          else list = next;
        }
        content = content.slice(0, match.index) + list + content.slice(match.index + match[0].length);
        break;
      }
      case 'insert_before_line_containing':
      case 'replace':
        break;
    }
  }
  return content === existing ? { unchanged: true, unresolved } : { content, unresolved };
};
