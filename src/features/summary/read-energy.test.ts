import type { Table } from 'mdast';

import { parseMarkdown } from '@/features/markdown/parse-markdown';
import { readNumber, readNutrition } from '@/features/markdown/plan-parts';
import { getReadyTemplates } from '@/features/templates/ready/ready-templates';

import { ENERGY_WORDS, readEnergy } from './read-energy';

const table = (energy: string) => `Tasty.

### Nutrition

| Energy | Protein | Carbs | Fat |
| --- | --- | --- | --- |
| ${energy} | 23 g | 84 g | 14 g |

### Steps
- [ ] Eat`;

it.each([
  ['550 kcal', 550],
  ['~1,250 kcal', 1250],
  ['๓๒๐ กิโลแคลอรี', 320],
  ['550', 550],
  ['2,092 kJ', 500],
])('reads %s', (written, energy) => {
  expect(readEnergy(table(written))).toBeCloseTo(energy);
});

it('reads a table with a row for each nutrient, in Thai', () => {
  const text = `| สารอาหาร (ต่อ 1 คน) | ปริมาณ |
| --- | --- |
| พลังงาน | 320 กิโลแคลอรี |
| โปรตีน | 30 กรัม |
| ไขมัน | 18 กรัม |`;
  expect(readEnergy(text)).toBe(320);
});

it('finds nothing in a text without a nutrition table', () => {
  expect(readEnergy('- [ ] Oats — 50 g — 190 kcal')).toBeUndefined();
  expect(readEnergy('| Day | Plan |\n| --- | --- |\n| Mon | Run |')).toBeUndefined();
  expect(readEnergy('a | b\n\nc | d')).toBeUndefined();
});

it('counts one serving, also if a plan has two tables', () => {
  expect(readEnergy(`${table('550 kcal')}\n\n${table('2,200 kcal')}`)).toBe(550);
});

it.each(['en', 'th'] as const)(
  'agrees with the cards of the ready-made templates in %s',
  (language) => {
    const templates = getReadyTemplates(language);
    const found = templates.flatMap(({ input: { markdown } }) => {
      const nutrition = parseMarkdown(markdown)
        .children.filter((node): node is Table => node.type === 'table')
        .map(readNutrition)
        .find(Boolean);
      const expected = nutrition && readNumber(nutrition.energy.amount);
      expect(readEnergy(markdown)).toBe(expected);
      if (expected === undefined) return [];
      expect(ENERGY_WORDS.some((word) => markdown.toLowerCase().includes(word))).toBe(true);
      return expected;
    });
    expect(found.length).toBeGreaterThan(0);
  },
);
