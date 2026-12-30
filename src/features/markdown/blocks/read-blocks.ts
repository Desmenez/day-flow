import type { Heading, List, ListItem, Paragraph, RootContent, Table } from 'mdast';
import { toString } from 'mdast-util-to-string';

import { readMiniApp } from '../mini-app';
import { readOnlineParts } from '../online-part';
import { parseMarkdown } from '../parse-markdown';
import { FULL_WIDTH, readPhotoLook } from '../photo-look';
import {
  isTaskList,
  readFacts,
  readNutrition,
  splitFacts,
  readTaskParts,
  taskListKind,
} from '../plan-parts';
import { isSimpleBlock } from '../rich-text-limits';
import {
  newId,
  type Block,
  type BlockContent,
  type BlockTitle,
  type Row,
  type TasksBlock,
} from './block';
import { writeInline, writeNodes } from './inline-text';

/** A whole plan as blocks. */
export type Doc = {
  /** Details such as "title: ..." and a heading that repeats the title, exactly as written. */
  start: string;
  /** That heading alone, if there is one. */
  titleLine?: string;
  /** The block that `start` stood above. */
  firstId?: string;
  blocks: Block[];
  /** What stood after the block `lastId`, which is only empty space. */
  end: string;
  lastId?: string;
};

type Range = { from: number; to: number };

function rangeOf(markdown: string, node: RootContent | ListItem): Range {
  const [from = 0, to = 0] = [node.position?.start.offset, node.position?.end.offset];
  // From the start of the line, because the spaces there say how deep the next lines are.
  return { from: markdown.lastIndexOf('\n', from - 1) + 1, to };
}

const titleOf = (markdown: string, node: Heading): BlockTitle => {
  const { from, to } = rangeOf(markdown, node);
  return {
    depth: node.depth,
    markdown: writeInline(node.children),
    source: markdown.slice(from, to),
  };
};

/** Takes away the spaces that all lines of an indented list begin with. */
const dedent = (text: string, spaces: number) =>
  spaces > 0 ? text.replace(new RegExp(`\n {1,${spaces}}`, 'g'), '\n') : text;

/** The rows of a list of tasks, or nothing if one has no words of its own. */
function readRows(
  markdown: string,
  list: List,
  heading: string,
): Pick<TasksBlock, 'list' | 'marker' | 'hasSameNumbers' | 'rows'> | undefined {
  const kind = taskListKind(list, heading);
  const rows: Row[] = [];
  let end: number | undefined;
  for (const item of list.children) {
    const [line] = item.children;
    const [from, to] = [item.position?.start.offset, item.position?.end.offset];
    const lineEnd = line?.position?.end.offset;
    if (line?.type !== 'paragraph' || from === undefined || lineEnd === undefined) return undefined;
    const indent = (item.position?.start.column ?? 1) - 1;
    const source = dedent(markdown.slice(from, to), indent);
    const { photo, emoji = '', title, amount, value, detail } = readTaskParts(line, kind);
    rows.push({
      id: newId(),
      source,
      marker: /^\S+/.exec(source)?.[0],
      gap: end === undefined ? undefined : markdown.slice(end, from).replace(/[ \t]+$/, ''),
      checked: item.checked === true,
      photo,
      emoji,
      name: writeInline(title),
      amount: writeInline(amount ?? []),
      value: writeInline(value ?? []),
      detail: writeInline(detail),
      nested: dedent(markdown.slice(lineEnd, to), indent),
    });
    end = to;
  }
  const [first, second] = rows;
  const hasSameNumbers = list.ordered && first?.marker === second?.marker ? true : undefined;
  return { list: kind, marker: first?.marker ?? '-', hasSameNumbers, rows };
}

function readCells(markdown: string, { children, align }: Table) {
  const cells = children.map((row) =>
    row.children.map((cell) => {
      const from = cell.children[0]?.position?.start.offset;
      const to = cell.children.at(-1)?.position?.end.offset;
      return from === undefined || to === undefined ? '' : markdown.slice(from, to);
    }),
  );
  const width = Math.max(...cells.map((row) => row.length));
  return {
    align: Array.from({ length: width }, (_column, index) => align?.[index] ?? null),
    cells: cells.map((row) => Array.from({ length: width }, (_cell, index) => row[index] ?? '')),
  };
}

function readPhoto({ children }: Paragraph): BlockContent | undefined {
  const [image, ...others] = children;
  if (image?.type !== 'image') return undefined;
  const look = readPhotoLook(image.title);
  // Another title is the user's own.
  if (image.title && !look) return undefined;
  const { url, alt } = image;
  const { width, side } = look ?? { width: FULL_WIDTH, side: 'center' };
  const [next, ...rest] = others;
  // The space between the photo and the words isn't one of them.
  const words =
    next?.type === 'text' ? [{ ...next, value: next.value.trimStart() }, ...rest] : others;
  const text = writeInline(words).trim();
  if (text) {
    const isSimple = isSimpleBlock({ type: 'paragraph', children: words }, true);
    if (!look || side === 'center' || !isSimple) return undefined;
  }
  return { kind: 'photo', url, alt: alt ?? '', width, side, text };
}

/** What a part of the text is, or nothing if the editor has no fields for it. */
function readNode(
  markdown: string,
  node: RootContent,
  title: BlockTitle | undefined,
  heading: string,
): BlockContent | undefined {
  switch (node.type) {
    case 'heading':
      return isSimpleBlock(node)
        ? { kind: 'heading', depth: node.depth, markdown: writeInline(node.children) }
        : undefined;
    case 'thematicBreak':
      return { kind: 'line' };
    case 'code': {
      const miniApp = readMiniApp(node);
      return miniApp && { kind: 'app', ...miniApp };
    }
    case 'table':
      return {
        kind: 'table',
        isNutrition: readNutrition(node) !== undefined,
        title,
        ...readCells(markdown, node),
      };
    case 'blockquote':
      return node.children.every(
        (child) => child.type === 'paragraph' && isSimpleBlock(child, true),
      )
        ? { kind: 'text', style: 'quote', markdown: writeNodes(node.children) }
        : undefined;
    case 'list': {
      if (isTaskList(node)) {
        const list = readRows(markdown, node, heading);
        return list && { kind: 'tasks', title, ...list };
      }
      return isSimpleBlock(node)
        ? { kind: 'text', style: 'list', markdown: writeNodes([node]) }
        : undefined;
    }
    case 'paragraph': {
      if (readFacts(node)) return { kind: 'facts', facts: splitFacts(toString(node)) };
      const photo = readPhoto(node);
      if (photo) return photo;
      return isSimpleBlock(node, true)
        ? { kind: 'text', style: 'text', markdown: writeInline(node.children) }
        : undefined;
    }
    default:
      return undefined;
  }
}

/** Whether the heading above belongs to this part, so that both are one card. */
const takesHeading = (node: RootContent | undefined): node is List | Table =>
  (node?.type === 'list' && isTaskList(node)) ||
  (node?.type === 'table' && readNutrition(node) !== undefined);

/**
 * Reads a plan for editing. `title` is the one of the plan: a first heading that only repeats it
 * isn't shown on a page, so it isn't here either.
 */
export function readDoc(markdown: string, title = ''): Doc {
  const { children } = parseMarkdown(markdown);
  const blocks: Block[] = [];
  let end = 0;
  /** Adds a block and says what is between it and the one before. */
  const add = (block: Block, { from, to }: Range) => {
    const previous = blocks.at(-1);
    if (previous) previous.next = { id: block.id, gap: markdown.slice(end, from) };
    blocks.push(block);
    end = to;
  };

  let index = 0;
  if (children[index]?.type === 'yaml') index += 1;
  const repeated = children[index];
  let titleLine: string | undefined;
  if (
    repeated?.type === 'heading' &&
    repeated.depth === 1 &&
    title.trim() &&
    toString(repeated).trim() === title.trim()
  ) {
    const { from, to } = rangeOf(markdown, repeated);
    titleLine = markdown.slice(from, to);
    index += 1;
  }
  const first = children[index];
  const start = first ? markdown.slice(0, rangeOf(markdown, first).from) : markdown;

  for (; index < children.length; index += 1) {
    let node = children[index] as RootContent;
    let range = rangeOf(markdown, node);
    const online = node.type === 'paragraph' ? readOnlineParts(node) : undefined;
    if (online) {
      const lines = markdown.slice(range.from, range.to).split('\n');
      if (lines.length === online.length) {
        let from = range.from;
        online.forEach((part, at) => {
          const line = lines[at] ?? '';
          // Two spaces or "\" at its end only begin a new line.
          const source = at < lines.length - 1 ? line.replace(/(?:\s+|\\)$/, '') : line;
          add({ id: newId(), kind: 'online', part, source }, { from, to: from + source.length });
          from += line.length + 1;
        });
        continue;
      }
    }

    let heading: BlockTitle | undefined;
    let words = '';
    const below = children[index + 1];
    if (node.type === 'heading' && takesHeading(below)) {
      const gap = markdown.slice(rangeOf(markdown, node).to, rangeOf(markdown, below).from);
      const own = { ...titleOf(markdown, node), gap };
      // A list that can't be edited stays apart from its heading, which can.
      const content = readNode(markdown, below, own, toString(node));
      if (content) {
        heading = own;
        words = toString(node);
        node = below;
        range = { from: range.from, to: rangeOf(markdown, below).to };
        index += 1;
      }
    }
    const source = markdown.slice(range.from, range.to);
    const content = online ? undefined : readNode(markdown, node, heading, words);
    add({ id: newId(), source, ...(content ?? { kind: 'kept' }) }, range);
  }

  return {
    start,
    titleLine,
    firstId: blocks[0]?.id,
    blocks,
    end: first ? markdown.slice(end) : '',
    lastId: blocks.at(-1)?.id,
  };
}
