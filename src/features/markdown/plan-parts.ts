import type { List, Paragraph, PhrasingContent, Table, Text } from 'mdast';
import { toString } from 'mdast-util-to-string';

import { takePhoto } from './photo-text';

/**
 * Finds the parts of a plan that have their own look, such as ingredients, steps and nutrition.
 * They are ordinary Markdown, so the text stays readable in any other app. What isn't recognised
 * is shown as usual, and nothing is left out.
 */

/** A step or an ingredient, in the pieces it is drawn in. */
export type TaskParts = {
  /** The ID of the user's picture. */
  photo?: string;
  /** Shown while there is no picture. */
  emoji?: string;
  title: PhrasingContent[];
  /** Of an ingredient, such as "50 g". */
  amount?: PhrasingContent[];
  /** At the end of the row, such as "190 kcal". */
  value?: PhrasingContent[];
  /** Everything after the first line. */
  detail: PhrasingContent[];
};

export type TaskListKind = 'items' | 'steps' | 'plain';

const NEW_LINE = /\s*\n\s*/;
const SEPARATOR = /\s+[—|]\s+/;
const EMOJI =
  /^\s*((?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[\d#*]\uFE0F?\u20E3)(?:[\uFE0F\u200D]|\p{Emoji_Modifier}|\p{Extended_Pictographic})*)\s*/u;
const AMOUNT = /^[~≈]?\s*[\d๐-๙½¼¾⅓⅔]/;
/** Headings whose steps are done in order, and so get a number. */
const STEPS_HEADING = /step|instruction|method|direction|how to|ขั้นตอน|วิธี/i;
const OWN_NUMBER = /^\s*(?:step\b|ขั้น|[\d๐-๙]+\s*[.):])/i;

const textNode = (value: string): Text[] => (value ? [{ type: 'text', value }] : []);

/** Splits at the first place in the text itself, not within bold or a link. */
function splitAt(
  nodes: PhrasingContent[],
  separator: RegExp,
): [PhrasingContent[], PhrasingContent[]] | undefined {
  for (const [index, node] of nodes.entries()) {
    const [before, after] = [nodes.slice(0, index), nodes.slice(index + 1)];
    if (node.type === 'break' && separator === NEW_LINE) return [before, after];
    if (node.type !== 'text') continue;
    const found = separator.exec(node.value);
    if (!found) continue;
    return [
      [...before, ...textNode(node.value.slice(0, found.index))],
      [...textNode(node.value.slice(found.index + found[0].length)), ...after],
    ];
  }
  return undefined;
}

/** Takes an emoji from the start of the text, also if it is within bold. */
function takeEmoji(nodes: PhrasingContent[]): { emoji?: string; rest: PhrasingContent[] } {
  const [first, ...others] = nodes;
  if (first?.type === 'text') {
    const found = EMOJI.exec(first.value);
    if (!found) return { rest: nodes };
    return { emoji: found[1], rest: [...textNode(first.value.slice(found[0].length)), ...others] };
  }
  if (first?.type === 'strong' || first?.type === 'emphasis') {
    const { emoji, rest } = takeEmoji(first.children);
    if (!emoji) return { rest: nodes };
    return { emoji, rest: rest.length > 0 ? [{ ...first, children: rest }, ...others] : others };
  }
  return { rest: nodes };
}

const plainText = (nodes: PhrasingContent[]) => toString({ type: 'paragraph', children: nodes });

/** "Oats — 50 g — 190 kcal" in its two or three pieces. */
function splitItem(line: PhrasingContent[]) {
  const [title, rest] = splitAt(line, SEPARATOR) ?? [];
  if (!title || !rest || !/\p{L}/u.test(plainText(title))) return undefined;
  const [amount, value] = splitAt(rest, SEPARATOR) ?? [rest, undefined];
  if (!plainText(amount).trim() || (value && splitAt(value, SEPARATOR))) return undefined;
  return { title, amount, value };
}

export const isTaskList = (list: List): boolean =>
  list.children.length > 0 && list.children.every(({ checked }) => typeof checked === 'boolean');

/** `heading` is the one right above the list. */
export function taskListKind(list: List, heading = ''): TaskListKind {
  const half = list.children.length / 2;
  const lines = list.children.map(({ children: [first, ...others] }) => {
    const nodes = first?.type === 'paragraph' ? first.children : [];
    const isLong = splitAt(nodes, NEW_LINE) !== undefined || others.length > 0;
    return { nodes, isLong };
  });
  if (lines.every(({ isLong }) => !isLong)) {
    const items = lines.filter(({ nodes }) => {
      const item = splitItem(nodes);
      return item && AMOUNT.test(plainText(item.amount));
    });
    return items.length >= half ? 'items' : 'plain';
  }
  const isSteps = lines.filter(({ isLong }) => isLong).length >= half;
  return isSteps && STEPS_HEADING.test(heading) ? 'steps' : 'plain';
}

export function readTaskParts(line: Paragraph, kind: TaskListKind): TaskParts {
  const [head, detail] = splitAt(line.children, NEW_LINE) ?? [line.children, []];
  const { photo, rest: words } = takePhoto(head);
  const { emoji, rest } = takeEmoji(words);
  // Only an emoji: then it is the text.
  if (rest.length === 0) return { photo, title: words, detail };
  const item = kind === 'items' ? splitItem(rest) : undefined;
  return item ? { photo, emoji, ...item, detail } : { photo, emoji, title: rest, detail };
}

/** Whether a step already says which one it is. */
export const hasOwnNumber = (title: PhrasingContent[]): boolean =>
  OWN_NUMBER.test(plainText(title));

export type FactKind = 'time' | 'servings' | 'level' | 'other';
/** `emoji` is only there when no icon of our own says the same. */
export type Fact = { text: string; kind: FactKind; emoji?: string };

const FACT_KINDS: [FactKind, RegExp][] = [
  ['time', /\d.*(min|hour|hr|นาที|ชั่วโมง|ชม)/i],
  ['servings', /serv|portion|people|เสิร์ฟ|ที่$|คน/i],
  ['level', /easy|medium|hard|beginner|ง่าย|ปานกลาง|ยาก/i],
];
const MAX_FACT_LENGTH = 24;

/** The pieces of such a line, as written. */
export const splitFacts = (line: string): string[] =>
  line.split(/\s+[·•|]\s+/).map((text) => text.trim());

/** A line such as "Prep 5 min · 1 serving · Easy". */
export function readFacts({ children }: Paragraph): Fact[] | undefined {
  const [only, ...others] = children;
  if (only?.type !== 'text' || others.length > 0 || only.value.includes('\n')) return undefined;
  const texts = splitFacts(only.value);
  const isShort = texts.every((text) => text && text.length <= MAX_FACT_LENGTH);
  if (texts.length < 2 || texts.length > 4 || !isShort) return undefined;
  return texts.map((written) => {
    const kind = FACT_KINDS.find(([, pattern]) => pattern.test(written))?.[0] ?? 'other';
    const [start = '', emoji] = EMOJI.exec(written) ?? [];
    const text = written.slice(start.length);
    // Only an emoji: then it is the text.
    if (!emoji || !text) return { text: written, kind };
    return kind === 'other' ? { text, kind, emoji } : { text, kind };
  });
}

export type Macro = 'protein' | 'carbs' | 'fat';
export type Nutrition = {
  energy: { amount: string; unit: string };
  macros: {
    name: Macro;
    amount: string;
    /** Its part of the energy, from 0 to 1. */ share?: number;
  }[];
  /** Such as "Per serving". */
  caption?: string;
  /** Everything else in the table, as written. */
  others: { name: string; amount: string }[];
};

const NUTRIENTS: Record<Macro | 'energy', RegExp> = {
  energy: /^(energy|calories?|kcal|พลังงาน(รวม|ทั้งหมด)?|แคลอรี่?)$/i,
  protein: /^(protein|โปรตีน)$/i,
  carbs: /^(carbs?|(total )?carbohydrates?|คาร์บ|คาร์โบไฮเดรต)$/i,
  fat: /^((total )?fats?|ไขมัน(รวม|ทั้งหมด)?)$/i,
};
const KCAL_PER_GRAM: Record<Macro, number> = { protein: 4, carbs: 4, fat: 9 };
const MACROS: Macro[] = ['protein', 'carbs', 'fat'];
const GENERIC_CAPTION = /^(amount|value|quantity|ปริมาณ|จำนวน|ค่า)?$/i;

/** "Energy (kcal)" as its name and unit. */
function readName(cell: string) {
  const [, name = '', unit = ''] = /^([^(]*)(?:\(([^)]*)\))?/.exec(cell) ?? [];
  return { name: name.replace(EMOJI, '').trim(), unit: unit.trim() };
}

/** The first number in a text, also with Thai digits. */
export function readNumber(text: string): number | undefined {
  const latin = text.replace(/[๐-๙]/g, (digit) => String(digit.charCodeAt(0) - 0x0e50));
  const found = /\d+(?:\.\d+)?/.exec(latin.replace(/(\d),(?=\d{3})/g, '$1'));
  return found ? Number(found[0]) : undefined;
}

const nutrientOf = (cell = '') =>
  (Object.keys(NUTRIENTS) as (Macro | 'energy')[]).find((key) =>
    NUTRIENTS[key].test(readName(cell).name),
  );

/** Whether a cell is the name of the energy, protein, carbs or fat. */
export const isNutrient = (cell: string): boolean => nutrientOf(cell) !== undefined;

/** A table with the energy and at least one of protein, carbs and fat of one thing. */
export function readNutrition({ children: rows }: Table): Nutrition | undefined {
  const cells = rows.map((row) => row.children.map((cell) => toString(cell).trim()));
  const [header = [], ...body] = cells;

  let pairs: [string, string][];
  let caption: string | undefined;
  if (body.length === 1 && header.filter((cell) => nutrientOf(cell)).length >= 2) {
    pairs = header.map((name, index) => [name, body[0]?.[index] ?? '']);
  } else if (cells.every((row) => row.length === 2)) {
    const isHeader = !nutrientOf(header[0]);
    if (isHeader) {
      const [first = '', second = ''] = header;
      caption = (GENERIC_CAPTION.test(second) ? readName(first).unit : second) || undefined;
    }
    pairs = (isHeader ? body : cells).map(([name = '', amount = '']) => [name, amount]);
  } else return undefined;

  const found: Partial<Record<Macro | 'energy', string>> = {};
  const others: Nutrition['others'] = [];
  for (const [cell, amount] of pairs) {
    const nutrient = nutrientOf(cell);
    const { unit } = readName(cell);
    if (nutrient && found[nutrient] === undefined && readNumber(amount) !== undefined) {
      found[nutrient] = unit && !/\p{L}/u.test(amount) ? `${amount} ${unit}` : amount;
    } else if (!cell && amount) caption ??= amount;
    else if (cell || amount) others.push({ name: cell, amount });
  }
  const names = MACROS.filter((name) => found[name] !== undefined);
  if (found.energy === undefined || names.length === 0) return undefined;

  const energies = names.map((name) => (readNumber(found[name] ?? '') ?? 0) * KCAL_PER_GRAM[name]);
  const total = energies.reduce((sum, energy) => sum + energy, 0);
  // With one of them missing, the parts would be wrong.
  const hasShares = names.length === MACROS.length && total > 0;
  const [, amount = '', unit = ''] = /^([^\p{L}]*?)\s*(\p{L}.*)?$/u.exec(found.energy) ?? [];
  return {
    energy: amount ? { amount, unit: unit || 'kcal' } : { amount: found.energy, unit: '' },
    macros: names.map((name, index) => ({
      name,
      amount: /\p{L}/u.test(found[name] ?? '') ? (found[name] ?? '') : `${found[name]} g`,
      share: hasShares ? (energies[index] ?? 0) / total : undefined,
    })),
    caption,
    others,
  };
}
