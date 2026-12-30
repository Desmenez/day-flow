import type { TasksBlock } from '@/features/markdown/blocks/block';
import { readPlain } from '@/features/markdown/blocks/inline-text';
import type { MiniApp } from '@/features/markdown/mini-app';
import {
  breathing,
  budget,
  cards,
  focus,
  intervals,
  log,
  meals,
  reading,
  servings,
  timers,
  topics,
  water,
} from '@/features/templates/ready/tools';
import type { Language } from '@/i18n/translate';
import type { TranslationKey } from '@/i18n/en';
import type { Translate } from '@/i18n/use-i18n';

import type { IconName } from './describe-block';

/** The ready-made mini apps that can be added to a plan, and what each one asks for first. */

export type ToolKind =
  | 'timers'
  | 'intervals'
  | 'focus'
  | 'servings'
  | 'water'
  | 'log'
  | 'budget'
  | 'cards'
  | 'topics'
  | 'reading'
  | 'breathing'
  | 'meals';

export type ToolField = { key: string; label: TranslationKey; start: string; isNumber: boolean };
/** Rows of a name and, for most, something that belongs to it. */
export type ToolRows = {
  label: TranslationKey;
  name: TranslationKey;
  value?: TranslationKey;
  isNumber?: boolean;
  start: [name: string, value: string][];
};
type Answers = { title: string; fields: Record<string, string>; rows: [string, string][] };

export type Tool = {
  kind: ToolKind;
  icon: IconName;
  fields?: ToolField[];
  rows?: (t: Translate, ingredients: [string, string][]) => ToolRows;
  build: (language: Language, answers: Answers, t: Translate) => MiniApp;
};

/** What is written as a number, or `other` if it isn't one that makes sense. */
export function readNumber(text: string | undefined, other: number): number {
  const latin = (text ?? '').replace(/[๐-๙]/g, (digit) => String(digit.charCodeAt(0) - 0x0e50));
  const number = Number(/\d+(?:\.\d+)?/.exec(latin.replace(/,/g, ''))?.[0]);
  return number > 0 ? number : other;
}

/** "400 g" as a number and a unit. "½" and words count as they are, without a number. */
function readAmount(text: string): [amount: number, unit: string] {
  const [, number, unit = ''] = /^\s*([\d.,]+)\s*(.*)$/.exec(text) ?? [];
  return number ? [readNumber(number, 1), unit.trim()] : [1, text.trim()];
}

const number = (key: string, label: TranslationKey, start: string): ToolField => ({
  key,
  label,
  start,
  isNumber: true,
});

export const TOOLS: Tool[] = [
  {
    kind: 'timers',
    icon: 'timer-outline',
    rows: (t) => ({
      label: 'tool.timers.rows',
      name: 'tool.name',
      value: 'tool.minutes',
      isNumber: true,
      start: [[t('tool.timers.first'), '10']],
    }),
    build: (language, { title, rows }) =>
      timers(
        language,
        title,
        rows.map(([name, minutes]) => [name, readNumber(minutes, 5)]),
      ),
  },
  {
    kind: 'intervals',
    icon: 'barbell-outline',
    fields: [
      number('work', 'tool.intervals.work', '40'),
      number('rest', 'tool.intervals.rest', '20'),
      number('rounds', 'tool.intervals.rounds', '8'),
    ],
    build: (language, { title, fields }, t) =>
      intervals(
        language,
        title,
        [
          [t('tool.intervals.go'), Math.round(readNumber(fields.work, 40))],
          [t('tool.intervals.pause'), Math.round(readNumber(fields.rest, 20)), 'rest'],
        ],
        { rounds: Math.min(99, Math.ceil(readNumber(fields.rounds, 8))), canChange: true },
      ),
  },
  {
    kind: 'focus',
    icon: 'hourglass-outline',
    fields: [number('goal', 'tool.focus.goal', '4')],
    build: (language, { title, fields }) =>
      focus(language, title, Math.min(12, Math.ceil(readNumber(fields.goal, 4)))),
  },
  {
    kind: 'servings',
    icon: 'people-outline',
    fields: [number('base', 'tool.servings.base', '2')],
    rows: (_t, ingredients) => ({
      label: 'tool.servings.rows',
      name: 'tool.name',
      value: 'editor.row.amount',
      start: ingredients.length > 0 ? ingredients : [['', '']],
    }),
    build: (language, { title, fields, rows }) =>
      servings(
        language,
        title,
        Math.ceil(readNumber(fields.base, 2)),
        rows.map(([name, amount]) => [name, ...readAmount(amount)]),
      ),
  },
  {
    kind: 'water',
    icon: 'water-outline',
    fields: [number('goal', 'tool.water.goal', '8'), number('ml', 'tool.water.ml', '250')],
    build: (language, { title, fields }) =>
      water(
        language,
        title,
        Math.min(30, Math.ceil(readNumber(fields.goal, 8))),
        Math.round(readNumber(fields.ml, 250)),
      ),
  },
  {
    kind: 'log',
    icon: 'trending-up-outline',
    fields: [{ key: 'unit', label: 'tool.log.unit', start: '', isNumber: false }],
    build: (language, { title, fields }) => log(language, title, fields.unit?.trim() ?? ''),
  },
  {
    kind: 'budget',
    icon: 'wallet-outline',
    fields: [number('limit', 'tool.budget.limit', '1000')],
    rows: () => ({
      label: 'tool.budget.rows',
      name: 'tool.name',
      value: 'editor.row.amount',
      isNumber: true,
      start: [['', '']],
    }),
    build: (language, { title, fields, rows }) =>
      budget(
        language,
        title,
        readNumber(fields.limit, 1000),
        rows.map(([name, amount]) => [name, readNumber(amount, 0)]),
      ),
  },
  {
    kind: 'cards',
    icon: 'albums-outline',
    rows: () => ({
      label: 'tool.cards.rows',
      name: 'tool.cards.front',
      value: 'tool.cards.back',
      start: [
        ['', ''],
        ['', ''],
      ],
    }),
    build: (language, { title, rows }) => cards(language, title, rows),
  },
  {
    kind: 'topics',
    icon: 'school-outline',
    rows: () => ({ label: 'tool.topics.rows', name: 'tool.name', start: [['', '']] }),
    build: (language, { title, rows }) =>
      topics(
        language,
        title,
        rows.map(([name]) => name),
      ),
  },
  {
    kind: 'reading',
    icon: 'book-outline',
    fields: [number('daily', 'tool.reading.daily', '15')],
    build: (language, { title, fields }) =>
      reading(language, title, Math.ceil(readNumber(fields.daily, 15))),
  },
  {
    kind: 'breathing',
    icon: 'leaf-outline',
    build: (language, { title }, t) => {
      const [inside, outside, hold] = [
        t('tool.breathing.in'),
        t('tool.breathing.out'),
        t('tool.breathing.hold'),
      ];
      return breathing(language, title, [
        {
          name: t('tool.breathing.relax'),
          steps: [
            [inside, 4, 'large'],
            [outside, 6, 'small'],
          ],
        },
        {
          name: t('tool.breathing.box'),
          steps: [
            [inside, 4, 'large'],
            [hold, 4, 'large'],
            [outside, 4, 'small'],
            [hold, 4, 'small'],
          ],
        },
      ]);
    },
  },
  {
    kind: 'meals',
    icon: 'restaurant-outline',
    build: (language, { title }) => meals(language, title),
  },
];

/** The ingredients of a plan, for a tool that calculates with them. */
export const ingredientsOf = (lists: TasksBlock[]): [string, string][] =>
  lists
    .filter(({ list }) => list === 'items')
    .flatMap(({ rows }) =>
      rows.map(({ name, amount }): [string, string] => [readPlain(name), readPlain(amount)]),
    )
    .filter(([name, amount]) => name && /^\s*[\d.,]+/.test(amount));

/** Whether a tool has what it needs. One with rows needs at least one with a name. */
export const cleanRows = (rows: [string, string][]): [string, string][] =>
  rows
    .map(([name, value]): [string, string] => [name.trim(), value.trim()])
    .filter(([name]) => name !== '');
