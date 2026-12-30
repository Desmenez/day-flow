import type {
  BlockContent,
  List,
  ListItem,
  Nodes,
  Paragraph,
  PhrasingContent,
  RootContent,
} from 'mdast';
import { gfmToMarkdown } from 'mdast-util-gfm';
import { toMarkdown } from 'mdast-util-to-markdown';
import { toString } from 'mdast-util-to-string';

import { listTasks } from './list-tasks';
import { parseMarkdown } from './parse-markdown';

/**
 * Converts between Markdown and the HTML that the rich text editor reads and writes.
 *
 * The editor's document is a list of lines without nesting. It writes only a few tags, always
 * escaped the same way, so this doesn't need to understand HTML in general.
 */

type Mark = 'link' | 'strong' | 'emphasis' | 'delete' | 'code';
/** From the outside in, so that neighbouring words share as much formatting as they can. */
const MARKS: Mark[] = ['link', 'strong', 'emphasis', 'delete', 'code'];
const MARK_OF_TAG: Record<string, Mark> = {
  a: 'link',
  b: 'strong',
  i: 'emphasis',
  s: 'delete',
  code: 'code',
};

/** A piece of text with the same formatting. A link's value is its address. */
type Run = { text: string; marks: Partial<Record<Mark, string>> };
type LineKind = 'text' | 'bullet' | 'number' | 'task' | 1 | 2 | 3 | 4 | 5 | 6;
type Line = { kind: LineKind; checked: boolean; runs: Run[] };

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', nbsp: ' ' };

function unescape(text: string): string {
  return text.replace(/&(?:#(\d+)|([a-z]+));/g, (whole, code?: string, name?: string) =>
    code ? String.fromCodePoint(Number(code)) : (ENTITIES[name ?? ''] ?? whole),
  );
}

function readLines(html: string): Line[] {
  const lines: Line[] = [];
  let listKind: LineKind = 'bullet';
  let line: Line | undefined;
  let marks: Run['marks'] = {};

  for (const [, closing, name = '', attributes = '', text] of html.matchAll(
    /<(\/?)([a-z][a-z0-9]*)([^>]*)>|([^<]+)/g,
  )) {
    if (text !== undefined) {
      // Between lines there are only line breaks, for reading the HTML more easily.
      line?.runs.push({ text: unescape(text), marks });
      continue;
    }
    const mark = MARK_OF_TAG[name];
    if (mark) {
      const { [mark]: _ended, ...others } = marks;
      const url = unescape(/href="([^"]*)"/.exec(attributes)?.[1] ?? '');
      marks = closing ? others : { ...marks, [mark]: url };
    } else if (name === 'ul' || name === 'ol') {
      listKind = name === 'ol' ? 'number' : /checkbox/.test(attributes) ? 'task' : 'bullet';
    } else if (name === 'br') {
      lines.push({ kind: 'text', checked: false, runs: [] });
    } else if (name === 'p' || name === 'li' || /^h[1-6]$/.test(name)) {
      if (closing) {
        line = undefined;
        continue;
      }
      const kind = name === 'li' ? listKind : name === 'p' ? 'text' : (Number(name[1]) as 1);
      line = { kind, checked: / checked/.test(attributes), runs: [] };
      lines.push(line);
      marks = {};
    }
  }
  return lines;
}

const textOf = (runs: Run[]) => runs.map(({ text }) => text).join('');

/** Turns formatted pieces into nodes. Markdown can't have spaces just inside bold or italic. */
function toPhrasing(runs: Run[]): PhrasingContent[] {
  const nodes: PhrasingContent[] = [];
  const addText = (value: string) => {
    const last = nodes.at(-1);
    if (last?.type === 'text') last.value += value;
    else if (value) nodes.push({ type: 'text', value });
  };

  for (let index = 0; index < runs.length;) {
    const run = runs[index] as Run;
    const mark = MARKS.find((candidate) => run.marks[candidate] !== undefined);
    if (!mark) {
      addText(run.text);
      index += 1;
      continue;
    }
    const url = run.marks[mark] as string;
    const inside: Run[] = [];
    for (; index < runs.length && runs[index]?.marks[mark] === url; index += 1) {
      const { text, marks } = runs[index] as Run;
      const { [mark]: _handled, ...others } = marks;
      inside.push({ text, marks: others });
    }
    const [, before = '', content = '', after = ''] =
      /^(\s*)([\s\S]*?)(\s*)$/.exec(textOf(inside)) ?? [];
    addText(before);
    if (content) {
      if (mark === 'code') nodes.push({ type: 'inlineCode', value: content });
      else {
        const children = toPhrasing(trimRuns(inside));
        nodes.push(
          mark === 'link'
            ? { type: 'link', url, children: children as [] }
            : { type: mark, children },
        );
      }
      addText(after);
    }
  }
  return nodes;
}

function trimRuns(runs: Run[]): Run[] {
  const trimmed = [...runs];
  while (trimmed[0]?.text.trim() === '') trimmed.shift();
  while (trimmed.at(-1)?.text.trim() === '') trimmed.pop();
  return trimmed.map(({ text, marks }, index) => {
    const start = index === 0 ? text.trimStart() : text;
    return { text: index === trimmed.length - 1 ? start.trimEnd() : start, marks };
  });
}

/** Reads the editor's HTML. `firstLine` is its first words, without formatting. */
export function readRichText(html: string): { markdown: string; firstLine: string } {
  const lines = readLines(html).map((line) => ({ ...line, runs: trimRuns(line.runs) }));
  const nodes: RootContent[] = [];
  let previous: LineKind | undefined;

  for (const { kind, checked, runs } of lines) {
    const isEmpty = runs.length === 0;
    // An empty line ends a paragraph or a list. Empty steps and headings mean nothing.
    if (isEmpty) {
      if (kind === 'text') previous = undefined;
      continue;
    }
    const children = toPhrasing(runs);
    const last = nodes.at(-1);
    if (typeof kind === 'number') {
      nodes.push({ type: 'heading', depth: kind, children });
    } else if (kind === 'text') {
      if (previous === 'text' && last?.type === 'paragraph') {
        last.children.push({ type: 'break' }, ...children);
      } else {
        nodes.push({ type: 'paragraph', children });
      }
    } else {
      const item: ListItem = {
        type: 'listItem',
        spread: false,
        checked: kind === 'task' ? checked : null,
        children: [{ type: 'paragraph', children }],
      };
      if (previous === kind && last?.type === 'list') last.children.push(item);
      else {
        const ordered = kind === 'number';
        nodes.push({
          type: 'list',
          ordered,
          start: ordered ? 1 : null,
          spread: false,
          children: [item],
        });
      }
    }
    previous = kind;
  }

  const markdown = toMarkdown(
    { type: 'root', children: nodes },
    { extensions: [gfmToMarkdown()], bullet: '-', listItemIndent: 'one' },
  );
  const firstLine = lines.map(({ runs }) => textOf(runs)).find(Boolean) ?? '';
  return { markdown, firstLine };
}

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function toInlineHtml(nodes: PhrasingContent[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'strong':
          return `<b>${toInlineHtml(node.children)}</b>`;
        case 'emphasis':
          return `<i>${toInlineHtml(node.children)}</i>`;
        case 'delete':
          return `<s>${toInlineHtml(node.children)}</s>`;
        case 'inlineCode':
          return `<code>${escape(node.value)}</code>`;
        case 'link':
          return `<a href="${escape(node.url).replace(/"/g, '&quot;')}">${toInlineHtml(node.children)}</a>`;
        case 'break':
          return ' ';
        default:
          return escape(toString(node).replace(/\s*\n\s*/g, ' '));
      }
    })
    .join('');
}

function paragraphLines({ children }: Paragraph): string {
  const lines: PhrasingContent[][] = [[]];
  for (const node of children) {
    if (node.type === 'break') lines.push([]);
    else if (node.type === 'text') {
      // A line can also end without two spaces before it.
      node.value.split(/\s*\n\s*/).forEach((value, index) => {
        if (index > 0) lines.push([]);
        if (value) lines.at(-1)?.push({ type: 'text', value });
      });
    } else lines.at(-1)?.push(node);
  }
  return lines.map((line) => `<p>${toInlineHtml(line)}</p>`).join('\n');
}

const itemHtml = (blocks: BlockContent[]) =>
  blocks
    .map((block) => (block.type === 'paragraph' ? toInlineHtml(block.children) : plain(block)))
    .join(' ');

const plain = (node: Nodes) => escape(toString(node).replace(/\s*\n\s*/g, ' '));

/**
 * Markdown made by `readRichText`, for changing it in the editor. `checked` has the state of each
 * checkbox, in order. Text that the editor has no style for keeps its words.
 */
export function toRichText(markdown: string, checked: readonly boolean[]): string {
  const root = parseMarkdown(markdown);
  const positions = new Map(listTasks(root).map((task, position) => [task.node, position]));

  const listHtml = (list: List) => {
    const isTask = typeof list.children[0]?.checked === 'boolean';
    const tag = list.ordered ? 'ol' : 'ul';
    const items = list.children.map((item) => {
      const isChecked = isTask && checked[positions.get(item) ?? -1];
      return `<li${isChecked ? ' checked' : ''}>${itemHtml(item.children as BlockContent[])}</li>`;
    });
    return `<${tag}${isTask ? ' data-type="checkbox"' : ''}>\n${items.join('\n')}\n</${tag}>`;
  };

  const blocks = root.children.flatMap((node, index) => {
    const isSame = root.children[index - 1]?.type === node.type;
    // Two paragraphs or lists in a row would otherwise become one.
    const gap = isSame && (node.type === 'paragraph' || node.type === 'list') ? ['<br>'] : [];
    if (node.type === 'paragraph') return [...gap, paragraphLines(node)];
    if (node.type === 'list') return [...gap, listHtml(node)];
    if (node.type === 'heading') {
      return [`<h${node.depth}>${toInlineHtml(node.children)}</h${node.depth}>`];
    }
    return [`<p>${plain(node)}</p>`];
  });
  return blocks.length > 0 ? `<html>\n${blocks.join('\n')}\n</html>` : '';
}
