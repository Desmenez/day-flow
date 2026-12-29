import type { List, Paragraph, PhrasingContent, Table } from 'mdast';
import { toString } from 'mdast-util-to-string';

import { parseMarkdown } from './parse-markdown';
import {
  hasOwnNumber,
  readFacts,
  readNutrition,
  readTaskParts,
  taskListKind,
  type TaskListKind,
} from './plan-parts';

const first = <T>(markdown: string) => parseMarkdown(markdown).children[0] as T;
const textOf = (nodes?: PhrasingContent[]) =>
  nodes && toString({ type: 'paragraph', children: nodes });

function parts(markdown: string, kind: TaskListKind) {
  const line = first<List>(markdown).children[0]?.children[0] as Paragraph;
  const { emoji, title, amount, value, detail } = readTaskParts(line, kind);
  return [emoji, textOf(title), textOf(amount), textOf(value), textOf(detail)];
}

describe('taskListKind', () => {
  it.each([
    ['items', '- [ ] Oats — 50 g — 190 kcal\n- [ ] Creatine — to taste', ''],
    ['items', '- [ ] 🥛 **นมจืด** — ๒๕๐ มล.\n- [ ] Squats | 3 sets of 10', ''],
    ['steps', '- [ ] **Pour**\n  Add the milk.\n- [ ] **Mix**\n  30 seconds.', '👩‍🍳 วิธีการทำ'],
    ['steps', '- [ ] Pour\n\n  Add the milk.', 'Steps'],
    // Without a heading that says so, the order may not matter.
    ['plain', '- [ ] Passport\n  In the drawer.', 'What to pack'],
    ['plain', '- [ ] Milk\n- [ ] Eggs', 'Steps'],
    ['plain', '- [ ] 09:00 — 10:00 work', ''],
    ['plain', '- [ ] Call Mum — about dinner', ''],
  ])('finds %s in %j', (kind, markdown, heading) => {
    expect(taskListKind(first<List>(markdown), heading)).toBe(kind);
  });
});

describe('readTaskParts', () => {
  it.each<[string, TaskListKind, (string | undefined)[]]>([
    ['- [ ] 🥣 Oats — 50 g — 190 kcal', 'items', ['🥣', 'Oats', '50 g', '190 kcal', '']],
    ['- [ ] **🥛 Milk** — 250 ml', 'items', ['🥛', 'Milk', '250 ml', undefined, '']],
    ['- [ ] a — 1 — 2 — 3', 'items', [undefined, 'a — 1 — 2 — 3', undefined, undefined, '']],
    ['- [ ] Oats — 50 g', 'plain', [undefined, 'Oats — 50 g', undefined, undefined, '']],
    [
      '- [ ] 👨‍🍳 **ปั่นให้ละเอียด**\n  ปั่น 30 วินาที\n  แล้วพัก',
      'steps',
      ['👨‍🍳', 'ปั่นให้ละเอียด', undefined, undefined, 'ปั่น 30 วินาที\nแล้วพัก'],
    ],
    ['- [ ] a\\\n  b', 'steps', [undefined, 'a', undefined, undefined, 'b']],
    ['- [ ] 1️⃣ **Round one**\n  Go.', 'steps', ['1️⃣', 'Round one', undefined, undefined, 'Go.']],
    ['- [ ] 🎉', 'plain', [undefined, '🎉', undefined, undefined, '']],
    ['- [ ] 3 eggs', 'plain', [undefined, '3 eggs', undefined, undefined, '']],
  ])('splits %j as %s', (markdown, kind, expected) => {
    expect(parts(markdown, kind)).toEqual(expected);
  });
});

it('sees when a step has its own number', () => {
  const has = (value: string) => hasOwnNumber([{ type: 'text', value }]);
  expect(['Step 1 — Pour', 'ขั้นตอนที่ 2', '3. Mix', '4) Mix'].every(has)).toBe(true);
  expect(['Pour', '2 eggs', 'Stepping'].some(has)).toBe(false);
});

it('reads a line of short facts', () => {
  expect(readFacts(first('เตรียม 5 นาที · 1 เสิร์ฟ · ทำง่าย'))).toEqual([
    { text: 'เตรียม 5 นาที', kind: 'time' },
    { text: '1 เสิร์ฟ', kind: 'servings' },
    { text: 'ทำง่าย', kind: 'level' },
  ]);
  expect(readFacts(first('Just a sentence.'))).toBeUndefined();
  expect(readFacts(first('a · b · c · d · e'))).toBeUndefined();
  expect(readFacts(first(`Short · ${'long '.repeat(6)}`))).toBeUndefined();
});

it("leaves out an emoji that would stand next to the app's own icon", () => {
  expect(readFacts(first('⏱️ Prep 5 min · 🥛 1 serving · 👨‍🍳 Easy · 🔥 Hot'))).toEqual([
    { text: 'Prep 5 min', kind: 'time' },
    { text: '1 serving', kind: 'servings' },
    { text: 'Easy', kind: 'level' },
    { text: 'Hot', kind: 'other', emoji: '🔥' },
  ]);
});

describe('readNutrition', () => {
  const read = (markdown: string) => readNutrition(first<Table>(markdown));

  it('reads one row with a column for each', () => {
    const nutrition = read(
      '| พลังงาน | โปรตีน | คาร์บ | ไขมัน |\n|-|-|-|-|\n| 550 kcal | 23 g | 84 g | 14 g |',
    );
    expect(nutrition?.energy).toEqual({ amount: '550', unit: 'kcal' });
    expect(nutrition?.macros.map(({ amount }) => amount)).toEqual(['23 g', '84 g', '14 g']);
    // 92, 336 and 126 kcal.
    expect(nutrition?.macros[1]?.share).toBeCloseTo(336 / 554);
    expect(nutrition?.others).toEqual([]);
  });

  it('reads one line for each, and keeps everything else', () => {
    const nutrition = read(`| Nutrient | Per serving |
|-|-|
| Calories (kcal) | ~1,250 |
| Protein | 45 |
| Total fat | 12.5 g |
| Saturated fat | 3 g |
| Carbohydrates | 90 g |`);
    expect(nutrition).toMatchObject({
      energy: { amount: '~1,250', unit: 'kcal' },
      caption: 'Per serving',
      others: [{ name: 'Saturated fat', amount: '3 g' }],
    });
    expect(nutrition?.macros.map(({ name, amount }) => `${name} ${amount}`)).toEqual([
      'protein 45 g',
      'carbs 90 g',
      'fat 12.5 g',
    ]);
  });

  it('keeps what the numbers are for', () => {
    const table = (first: string, second: string) =>
      read(`| ${first} | ${second} |\n|-|-|\n| Energy | 320 kcal |\n| Protein | 30 g |`)?.caption;
    expect(table('สารอาหาร (ต่อ 1 คน)', 'ปริมาณ')).toBe('ต่อ 1 คน');
    expect(table('Nutrient', 'ปริมาณต่อ 1 เสิร์ฟ')).toBe('ปริมาณต่อ 1 เสิร์ฟ');
    expect(table('Nutrient', 'Amount')).toBeUndefined();
  });

  it('shows no parts when one of them is missing', () => {
    const nutrition = read(
      '| สารอาหาร | ปริมาณ |\n|-|-:|\n| พลังงาน | 350 กิโลแคลอรี |\n| โปรตีน | 45 กรัม |',
    );
    expect(nutrition).toMatchObject({
      energy: { amount: '350', unit: 'กิโลแคลอรี' },
      macros: [{ name: 'protein', amount: '45 กรัม', share: undefined }],
      caption: undefined,
    });
  });

  it.each([
    '| Meal | Energy | Protein |\n|-|-|-|\n| Lunch | 500 | 20 |\n| Dinner | 600 | 30 |',
    '| Day | Exercise |\n|-|-|\n| Mon | Run |',
    '| Nutrient | Amount |\n|-|-|\n| Calories | 100 |',
    '| Energy | Protein |\n|-|-|\n| low | high |',
  ])('leaves other tables alone: %j', (markdown) => {
    expect(read(markdown)).toBeUndefined();
  });
});
