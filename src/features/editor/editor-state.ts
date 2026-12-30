import type { PlanChoice } from '@/features/activities/plan';
import {
  changeBlock,
  newId,
  newRow,
  type Block,
  type HeadingBlock,
  type PhotoBlock,
  type TableBlock,
  type TextBlock,
} from '@/features/markdown/blocks/block';
import { toOneParagraph, writePlain } from '@/features/markdown/blocks/inline-text';
import { changeTitleLine, writeBlock, writeDoc } from '@/features/markdown/blocks/write-blocks';
import { readDoc, type Doc } from '@/features/markdown/blocks/read-blocks';
import { FULL_WIDTH, MAX_WIDTH_BESIDE } from '@/features/markdown/photo-look';
import { addCover, photoIdOf } from '@/features/markdown/photo-text';
import { isNutrient } from '@/features/markdown/plan-parts';
import type { CategoryChoice } from '@/features/templates/category-choice';

/** What the user does in the editor. Plain functions: nothing here changes what it is given. */

export type Draft = {
  title: string;
  categories: CategoryChoice;
  /** The ID of the photo above the plan. */
  cover?: string;
  doc: Doc;
  /** Empty if the time can't be changed. */
  choice?: PlanChoice;
};

export type History = {
  now: Draft;
  past: Draft[];
  /** What the last change was about. Typing in one place is one step to undo. */
  topic?: string;
  /** Counts the times something was undone, so that text fields begin again. */
  undos: number;
};

const MAX_STEPS = 60;

export const beginHistory = (now: Draft): History => ({ now, past: [], undos: 0 });

export function changeDraft(
  history: History,
  change: (draft: Draft) => Draft,
  topic?: string,
): History {
  const now = change(history.now);
  if (now === history.now) return history;
  const isSameStep = topic !== undefined && topic === history.topic;
  return {
    ...history,
    now,
    past: isSameStep ? history.past : [...history.past, history.now].slice(-MAX_STEPS),
    topic,
  };
}

export function undo(history: History): History {
  const now = history.past.at(-1);
  if (!now) return history;
  return { now, past: history.past.slice(0, -1), undos: history.undos + 1 };
}

/** The same draft if every part stayed as it was, so that looking at a part isn't a change. */
export const changeBlocks = (draft: Draft, change: (blocks: Block[]) => Block[]): Draft => {
  const before = draft.doc.blocks;
  const blocks = change(before);
  const isSame =
    blocks.length === before.length && blocks.every((block, index) => block === before[index]);
  return isSame ? draft : { ...draft, doc: { ...draft.doc, blocks } };
};

/**
 * A photo above everything else, as wide as the page, is the cover (decision 101). It becomes one
 * when the plan is opened or saved, so that it can still be moved right after it was added.
 */
export function takeCover(draft: Draft): Draft {
  const [top, ...blocks] = draft.doc.blocks;
  if (draft.cover || top?.kind !== 'photo' || top.width !== FULL_WIDTH || top.text) return draft;
  const cover = photoIdOf(top.url);
  return cover ? { ...draft, cover, doc: { ...draft.doc, blocks } } : draft;
}

/** The text without the cover, with the heading that repeats the title. */
export const textOf = ({ doc }: Draft, title: string): string =>
  writeDoc(changeTitleLine(doc, title));

/** The text to save. */
export function markdownOf(draft: Draft, title: string): string {
  const taken = takeCover(draft);
  const text = textOf(taken, title);
  return taken.cover ? addCover(text, taken.cover) : text;
}

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  const moved = items[from];
  if (from === to || moved === undefined || to < 0 || to >= items.length) return items;
  const others = items.filter((_item, index) => index !== from);
  return [...others.slice(0, to), moved, ...others.slice(to)];
}

/** Below the block `id`, or at the end. */
export function insertBelow(blocks: Block[], id: string | undefined, added: Block): Block[] {
  const at = blocks.findIndex((block) => block.id === id);
  const end = at < 0 ? blocks.length : at + 1;
  return [...blocks.slice(0, end), added, ...blocks.slice(end)];
}

export const replaceBlock = (blocks: Block[], id: string, others: Block[]): Block[] =>
  blocks.flatMap((block) => (block.id === id ? others : [block]));

/** A second one with the same content. */
export function copyBlock(block: Block): Block {
  const copy = { ...block, id: newId(), next: undefined };
  return copy.kind === 'tasks'
    ? { ...copy, rows: copy.rows.map((row) => ({ ...row, id: newId() })) }
    : copy;
}

/**
 * Tidies a text after typing: two paragraphs become two blocks, and an empty one goes away. It is
 * read again, so it is what the page of the plan will show.
 */
export function settleBlock(blocks: Block[], id: string): Block[] {
  const block = blocks.find((other) => other.id === id);
  if (!block || block.source !== undefined) return blocks;
  if (block.kind !== 'text' && block.kind !== 'heading') return blocks;
  const markdown = writeBlock(block);
  if (!markdown.trim()) return replaceBlock(blocks, id, []);
  if (block.kind === 'heading' || block.style === 'quote') return blocks;
  const parts = readDoc(markdown).blocks;
  const [only, ...others] = parts;
  if (!only) return blocks;
  if (others.length === 0 && only.kind === 'text' && only.style === block.style) return blocks;
  // Its first part keeps the ID, so that the page doesn't jump.
  const first = { ...only, id: block.id };
  const last = others.pop();
  if (!last) return replaceBlock(blocks, id, [{ ...first, next: block.next }]);
  return replaceBlock(blocks, id, [first, ...others, { ...last, next: block.next }]);
}

export type TextLook = 'text' | 'heading' | 'quote';

export const lookOf = (block: TextBlock | HeadingBlock): TextLook | undefined =>
  block.kind === 'heading' ? 'heading' : block.style === 'list' ? undefined : block.style;

/** Makes a text a heading or a tip, or the other way round. */
export function changeLook(block: TextBlock | HeadingBlock, look: TextLook): Block {
  if (look === lookOf(block)) return block;
  const { id, next, markdown } = block;
  if (look !== 'heading') return { id, next, kind: 'text', style: look, markdown };
  const words = toOneParagraph(markdown).replace(/\\?\s*\n\s*/g, ' ');
  return { id, next, kind: 'heading', depth: 3, markdown: words };
}

/** Puts the paragraph below a photo beside it, or else the one above, or leaves room for new words. */
export function putBeside(blocks: Block[], photo: PhotoBlock): Block[] {
  const at = blocks.findIndex(({ id }) => id === photo.id);
  const taken = [blocks[at + 1], blocks[at - 1]].find(
    (block): block is TextBlock => block?.kind === 'text' && block.style === 'text',
  );
  const beside = changeBlock(photo, {
    side: photo.side === 'center' ? 'left' : photo.side,
    width: Math.min(photo.width, 50),
    text: taken?.markdown ?? '',
  });
  return blocks.flatMap((block) =>
    block.id === photo.id
      ? [{ ...beside, next: undefined }]
      : block.id === taken?.id
        ? []
        : [block],
  );
}

/** Puts the words beside a photo below it again. */
export function putBelow(blocks: Block[], photo: PhotoBlock): Block[] {
  const alone = changeBlock(photo, { text: '' });
  if (!photo.text.trim()) return replaceBlock(blocks, photo.id, [alone]);
  const text: TextBlock = { id: newId(), kind: 'text', style: 'text', markdown: photo.text };
  return replaceBlock(blocks, photo.id, [alone, text]);
}

/** Changes how wide a photo is or where it stands. Its words move below if there is no room. */
export function changePhotoLook(
  blocks: Block[],
  photo: PhotoBlock,
  look: Partial<Pick<PhotoBlock, 'width' | 'side'>>,
): Block[] {
  const changed = changeBlock(photo, look);
  const hasRoom = changed.side !== 'center' && changed.width <= MAX_WIDTH_BESIDE;
  if (photo.text.trim() && !hasRoom) return putBelow(blocks, changed);
  return replaceBlock(blocks, photo.id, [changed]);
}

export type TableChange = 'addRow' | 'addColumn' | 'removeRow' | 'removeColumn';

/** Adds a row or column at the end, or takes the last one away. One of each always stays. */
export function changeTable(table: TableBlock, change: TableChange): TableBlock {
  const { cells, align } = table;
  const width = align.length;
  switch (change) {
    case 'addRow':
      return changeBlock(table, { cells: [...cells, align.map(() => '')] });
    case 'addColumn':
      return changeBlock(table, {
        cells: cells.map((row) => [...row, '']),
        align: [...align, null],
      });
    case 'removeRow':
      return cells.length > 2 ? changeBlock(table, { cells: cells.slice(0, -1) }) : table;
    case 'removeColumn':
      return width > 1
        ? changeBlock(table, {
            cells: cells.map((row) => row.slice(0, -1)),
            align: align.slice(0, -1),
          })
        : table;
  }
}

export function changeCell(table: TableBlock, row: number, column: number, markdown: string) {
  if (table.cells[row]?.[column] === markdown) return table;
  return changeBlock(table, {
    cells: table.cells.map((cells, at) =>
      at === row ? cells.map((cell, index) => (index === column ? markdown : cell)) : cells,
    ),
  });
}

/** Where a nutrient and its amount are in a table. */
type Place = [row: number, column: number];
export type Nutrient = { name: Place; amount: Place };

/** Whether the names stand beside each other in the header, and not below each other. */
const isWide = ({ cells: [header = [], ...body] }: TableBlock) =>
  body.length === 1 && header.filter(isNutrient).length >= 2;

/** The rows of a nutrition table, whichever way it is written. */
export function listNutrients(table: TableBlock): Nutrient[] {
  const { cells } = table;
  if (isWide(table)) {
    return (cells[0] ?? []).map((_cell, column) => ({ name: [0, column], amount: [1, column] }));
  }
  const rows = cells.map((_row, row): Nutrient => ({ name: [row, 0], amount: [row, 1] }));
  return isNutrient(cells[0]?.[0] ?? '') ? rows : rows.slice(1);
}

export const addNutrient = (table: TableBlock): TableBlock =>
  changeTable(table, isWide(table) ? 'addColumn' : 'addRow');

export function removeNutrient(table: TableBlock, { amount: [row, column] }: Nutrient): TableBlock {
  const isKept = (at: number) => at !== (isWide(table) ? column : row);
  return isWide(table)
    ? changeBlock(table, {
        cells: table.cells.map((cells) => cells.filter((_cell, index) => isKept(index))),
        align: table.align.filter((_side, index) => isKept(index)),
      })
    : changeBlock(table, { cells: table.cells.filter((_cells, index) => isKept(index)) });
}

/** Without those that were added and left empty. */
export const withoutEmptyNutrients = (table: TableBlock): TableBlock =>
  listNutrients(table)
    .filter((places) =>
      [places.name, places.amount].every(([row, column]) => !table.cells[row]?.[column]?.trim()),
    )
    // From the last one, so that the places of the others stay right.
    .reduceRight(removeNutrient, table);

/** What the new parts begin with, in the user's language. */
export type NewWords = {
  steps: string;
  items: string;
  nutrition: string;
  energy: string;
  protein: string;
  carbs: string;
  fat: string;
  facts: string[];
  columns: string[];
};
export type NewKind =
  | 'text'
  | 'heading'
  | 'quote'
  | 'line'
  | 'steps'
  | 'items'
  | 'checklist'
  | 'nutrition'
  | 'facts'
  | 'table';

export function makeBlock(kind: NewKind, words: NewWords): Block {
  const id = newId();
  const titled = (title: string) => ({ depth: 3, markdown: writePlain(title) });
  switch (kind) {
    case 'text':
    case 'quote':
      return { id, kind: 'text', style: kind, markdown: '' };
    case 'heading':
      return { id, kind, depth: 3, markdown: '' };
    case 'line':
      return { id, kind };
    case 'steps':
    case 'items':
      return {
        id,
        kind: 'tasks',
        list: kind,
        title: titled(words[kind]),
        marker: '-',
        rows: [newRow()],
      };
    case 'checklist':
      return { id, kind: 'tasks', list: 'plain', marker: '-', rows: [newRow()] };
    case 'nutrition':
      return {
        id,
        kind: 'table',
        isNutrition: true,
        title: titled(words.nutrition),
        align: [null, null, null, null],
        cells: [
          [words.energy, words.protein, words.carbs, words.fat].map(writePlain),
          ['0 kcal', '0 g', '0 g', '0 g'],
        ],
      };
    case 'facts':
      return { id, kind, facts: words.facts };
    case 'table':
      return {
        id,
        kind,
        isNutrition: false,
        align: words.columns.map(() => null),
        cells: [words.columns.map(writePlain), ...[1, 2].map(() => words.columns.map(() => ''))],
      };
  }
}
