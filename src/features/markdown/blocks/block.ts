import type { AlignType } from 'mdast';

import type { OnlinePart } from '../online-part';
import type { PhotoSide } from '../photo-look';
import type { TaskListKind } from '../plan-parts';

/**
 * A plan while it is being edited: a list of parts that can be moved, changed and deleted.
 * It is made from Markdown and written back as Markdown, and never saved itself.
 *
 * `source` is the text a part was read from. A part that has it is written back exactly like
 * that, so opening and saving a plan changes nothing. `changeBlock` takes it away.
 *
 * Fields named `markdown`, `name`, `detail` and so on hold Markdown without line structure, such
 * as "**Mix** well". The user never sees the signs.
 */
type BlockBase = {
  id: string;
  source?: string;
  /** What stood below it, and the exact space between the two. */
  next?: { id: string; gap: string };
};

/** The heading of a card, which moves together with it. */
export type BlockTitle = {
  depth: number;
  markdown: string;
  source?: string;
  /** The empty space between it and the card, as the user has it. */
  gap?: string;
};

/** A step, an ingredient or anything else with a checkbox. */
export type Row = {
  id: string;
  source?: string;
  /** What it began with, such as "3.". The lines below its first one are indented as far. */
  marker?: string;
  /** The exact space between it and the row that stood above. */
  gap?: string;
  checked: boolean;
  /** The ID of the user's picture. */
  photo?: string;
  emoji: string;
  name: string;
  amount: string;
  value: string;
  /** The explanation below the name. */
  detail: string;
  /** Lists and other things inside it, exactly as written. */
  nested: string;
};

export type TextBlock = BlockBase & {
  kind: 'text';
  style: 'text' | 'list' | 'quote';
  markdown: string;
};
export type HeadingBlock = BlockBase & { kind: 'heading'; depth: number; markdown: string };
export type TasksBlock = BlockBase & {
  kind: 'tasks';
  list: TaskListKind;
  title?: BlockTitle;
  /** What the first row begins with, such as "-" or "1.". */
  marker: string;
  /** Every row begins with the same number, as the user wrote them. */
  hasSameNumbers?: boolean;
  rows: Row[];
};
export type FactsBlock = BlockBase & { kind: 'facts'; facts: string[] };
export type TableBlock = BlockBase & {
  kind: 'table';
  isNutrition: boolean;
  title?: BlockTitle;
  align: AlignType[];
  /** The first row is the header. */
  cells: string[][];
};
export type PhotoBlock = BlockBase & {
  kind: 'photo';
  url: string;
  alt: string;
  width: number;
  side: PhotoSide;
  /** Beside the photo. Only if that isn't in the center. */
  text: string;
};
export type OnlineBlock = BlockBase & { kind: 'online'; part: OnlinePart };
export type AppBlock = BlockBase & { kind: 'app'; title: string; code: string };
export type LineBlock = BlockBase & { kind: 'line' };
/** Something the editor has no fields for. It can only be moved and deleted. */
export type KeptBlock = BlockBase & { kind: 'kept'; source: string };

export type Block =
  | TextBlock
  | HeadingBlock
  | TasksBlock
  | FactsBlock
  | TableBlock
  | PhotoBlock
  | OnlineBlock
  | AppBlock
  | LineBlock
  | KeptBlock;

/** A block of a kind that the user can add, before it is one. */
type Without<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type BlockContent = Without<Block, 'id' | 'source' | 'next'>;

let lastId = 0;
export const newId = (): string => `b${++lastId}`;

export const newRow = (
  fields: Partial<Omit<Row, 'id' | 'source' | 'marker' | 'gap'>> = {},
): Row => ({
  checked: false,
  emoji: '',
  name: '',
  amount: '',
  value: '',
  detail: '',
  nested: '',
  ...fields,
  id: newId(),
});

/** Changes a block, which is then written anew. */
export const changeBlock = <T extends Exclude<Block, KeptBlock>>(
  block: T,
  changes: Partial<Omit<T, 'id' | 'kind' | 'source' | 'next'>>,
): T => ({ ...block, ...changes, source: undefined });

const ROW_FIELDS = ['checked', 'photo', 'emoji', 'name', 'amount', 'value', 'detail'] as const;

/**
 * Changes a row, which is then written anew. If it is again like `original`, it is that one, so
 * that looking at a row, or taking back what was typed, changes nothing in the text.
 */
export function changeRow(
  row: Row,
  changes: Partial<Pick<Row, (typeof ROW_FIELDS)[number]>>,
  original: Row = row,
): Row {
  const changed = { ...row, ...changes, source: undefined };
  return ROW_FIELDS.every((field) => changed[field] === original[field]) ? original : changed;
}

/** Whether there is anything in a row. An empty one isn't saved. */
export const isEmptyRow = ({ photo, emoji, name, amount, value, detail, nested }: Row): boolean =>
  !photo && ![emoji, name, amount, value, detail, nested].some((text) => text.trim());
