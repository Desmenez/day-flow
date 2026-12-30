import { writeMiniApp } from '../mini-app';
import { writeOnlinePart } from '../online-part';
import { FULL_WIDTH, writePhotoLook } from '../photo-look';
import { writePhoto } from '../photo-text';
import type { Block, BlockTitle, PhotoBlock, Row, TableBlock, TasksBlock } from './block';
import { isEmptyRow } from './block';
import { toOneParagraph, writeNodes, writePlain } from './inline-text';
import type { Doc } from './read-blocks';

const NEW_BLOCK = '\n\n';

const oneLine = (markdown: string) => markdown.replace(/\\?\s*\n\s*/g, ' ').trim();

/** " — " stands between a name and its amount, so it can't be within one of them. */
const withoutSeparator = (markdown: string) =>
  markdown.replace(/(^|\s)—(?=\s|$)/g, '$1–').replace(/(^|\s)\|(?=\s|$)/g, '$1/');

const writeTitle = (title: BlockTitle | undefined): string => {
  if (!title) return '';
  const words = oneLine(title.markdown);
  return title.source ?? (words && `${'#'.repeat(title.depth)} ${words}`);
};

/** Indents the lines below the first one as far as the new marker of the row needs. */
function indentFor(text: string, marker: string, before: string): string {
  const more = marker.length - before.length;
  if (more > 0) return text.replace(/\n(?=[^\r\n])/g, `\n${' '.repeat(more)}`);
  return more < 0 ? text.replace(new RegExp(`\\n {1,${-more}}`, 'g'), '\n') : text;
}

function writeRow(row: Row, marker: string, list: TasksBlock['list']): string {
  const before = row.marker ?? marker;
  if (row.source !== undefined) {
    return indentFor(row.source, marker, before).replace(/^\S+/, marker);
  }
  const separated = list === 'items' || row.amount.trim() || row.value.trim();
  const words = [row.name, row.amount, row.value]
    .map((part) => (separated ? withoutSeparator(oneLine(part)) : oneLine(part)))
    .filter(Boolean)
    .join(' — ');
  const detail = toOneParagraph(row.detail);
  const head = [row.photo && writePhoto(row.photo), row.emoji.trim(), words]
    .filter(Boolean)
    .join(' ');
  // Without a name, the explanation is all there is.
  const lines = [head, ...detail.split('\n')].filter((line) => line.trim());
  const indent = ' '.repeat(marker.length + 1);
  return `${marker} [${row.checked ? 'x' : ' '}] ${lines.join(`\n${indent}`)}${indentFor(row.nested, marker, before)}`;
}

const joinTitle = (title: BlockTitle | undefined, body: string): string =>
  [writeTitle(title), body].filter(Boolean).join(title?.gap ?? NEW_BLOCK);

/** The marker of a row further down: numbers go up, unless all were the same. */
function markerAt({ marker, hasSameNumbers }: TasksBlock, index: number): string {
  const [, number, sign] = /^(\d+)([.)])$/.exec(marker) ?? [];
  return number && !hasSameNumbers ? `${Number(number) + index}${sign}` : marker;
}

function writeTasks(block: TasksBlock): string {
  const rows = block.rows.filter((row) => !isEmptyRow(row));
  // A new row, or one that was at the top, gets the space that the others have.
  const usualGap = block.rows.find(({ gap }) => gap !== undefined)?.gap ?? '\n';
  const written = rows.map((row, index) => {
    const text = writeRow(row, markerAt(block, index), block.list);
    return index === 0 ? text : `${row.gap ?? usualGap}${text}`;
  });
  return joinTitle(block.title, written.join(''));
}

const DELIMITERS = { left: ':--', center: ':-:', right: '--:' } as const;

function writeTable({ title, align, cells }: TableBlock): string {
  const line = (row: string[]) =>
    `| ${row.map((cell) => oneLine(cell).replace(/(?<!\\)\|/g, '\\|')).join(' | ')} |`;
  const [header = [], ...body] = cells;
  const table = [
    line(header),
    line(align.map((side) => (side ? DELIMITERS[side] : '---'))),
    ...body.map(line),
  ];
  return joinTitle(title, table.join('\n'));
}

function writePhotoBlock({ url, alt, width, side, text }: PhotoBlock): string {
  const isPlain = width === FULL_WIDTH && !text;
  const title = isPlain ? null : writePhotoLook({ width, side });
  const image = writeNodes([{ type: 'paragraph', children: [{ type: 'image', url, alt, title }] }]);
  const beside = side === 'center' ? '' : toOneParagraph(text);
  return beside ? `${image} ${beside}` : image;
}

/** The Markdown of one block. Empty if there is nothing in it. */
export function writeBlock(block: Block): string {
  if (block.source !== undefined) return block.source;
  switch (block.kind) {
    case 'text': {
      const markdown = block.markdown.trim();
      return block.style === 'quote' && markdown ? markdown.replace(/^/gm, '> ') : markdown;
    }
    case 'heading':
      return writeTitle({ depth: block.depth, markdown: block.markdown });
    case 'tasks':
      return writeTasks(block);
    case 'facts':
      return block.facts
        .map((fact) => writePlain(fact.replace(/[·•|\n]/g, ' ').replace(/\s+/g, ' ')))
        .filter(Boolean)
        .join(' · ');
    case 'table':
      return writeTable(block);
    case 'photo':
      return writePhotoBlock(block);
    case 'online':
      return writePlain(writeOnlinePart(block.part));
    case 'app':
      return writeMiniApp(block);
    case 'line':
      return '---';
    case 'kept':
      return block.source;
  }
}

/** What the last or first line of a list says about it: "-", "*", "." or ")". */
const lastListSign = (text: string): string | undefined => {
  const lines = text.split('\n').filter((line) => /^\S/.test(line));
  const [, bullet, number] = /^(?:([-*+])|\d+([.)])) /.exec(lines.at(-1) ?? '') ?? [];
  return bullet ?? number;
};
const firstListSign = (text: string): string | undefined =>
  lastListSign(text.split('\n', 1)[0] ?? '');

/** Gives a list another sign. Two lists of the same kind in a row would otherwise become one. */
const withOtherSign = (text: string): string =>
  text
    .replace(/^([-*+])(?= )/gm, (sign) => (sign === '-' ? '*' : '-'))
    .replace(/^(\d+)([.)])(?= )/gm, (_all, number: string, sign: string) =>
      sign === '.' ? `${number})` : `${number}.`,
    );

/** Writes the plan. What wasn't changed or moved is exactly as it was read. */
export function writeDoc({ start, firstId, blocks, end, lastId }: Doc): string {
  let text = '';
  let previous: Block | undefined;
  for (const block of blocks) {
    let written = writeBlock(block);
    if (!written.trim()) continue;
    const isInPlace = previous ? previous.next?.id === block.id : firstId === block.id;
    if (!previous) {
      // At the top, with another line further down, "---" would begin the details of a file.
      if (block.kind === 'line' && !start.trim()) written = '***';
      text = isInPlace || !start.trim() ? start : `${start.trimEnd()}${NEW_BLOCK}`;
    } else {
      const gap = previous.next?.gap ?? '';
      const isUnchanged = previous.source !== undefined && block.source !== undefined;
      const keepsGap = isInPlace && (isUnchanged || /\n[ \t]*\r?\n/.test(gap));
      if (!isInPlace) {
        const sign = lastListSign(text);
        if (sign && sign === firstListSign(written)) written = withOtherSign(written);
        // Below a list, code that is only indented would become a part of it.
        if (sign && /^(?: {4}|\t)/.test(written)) {
          written = `\`\`\`\n${written.replace(/^(?: {4}|\t)/gm, '')}\n\`\`\``;
        }
      }
      text += keepsGap ? gap : NEW_BLOCK;
    }
    text += written;
    previous = block;
  }
  if (!previous) return start;
  return previous.id === lastId ? text + end : text;
}

/** The plan with a new title: a heading in the text that repeated the old one follows it. */
export function changeTitleLine(doc: Doc, title: string): Doc {
  if (!doc.titleLine) return doc;
  const line = `# ${writePlain(title)}`;
  return { ...doc, start: doc.start.replace(doc.titleLine, () => line), titleLine: line };
}
