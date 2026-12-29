import { languageOfText } from './content-language';
import { firstLineOf, toEditorText } from './editor-text';

const rich = `Good for breakfast.

### Nutrition
| Energy | Protein |
| --- | --- |
| 550 kcal | 23 g |

### Steps
- [ ] 🥛 **Pour**
  Add the milk.
- [ ] 🥣 **Mix**
  30 seconds.`;

it('keeps text with more than the visual editor can hold, and only adds the ticks', () => {
  expect(toEditorText(rich, [false, true])).toEqual({
    markdown: rich.replace('- [ ] 🥣', '- [x] 🥣'),
    miniApps: [],
  });
});

it('opens simple text and ingredients in the visual editor', () => {
  expect(toEditorText('- [ ] 🥣 Oats — 50 g — 190 kcal', [true])).toMatchObject({
    html: expect.stringContaining('<li checked>🥣 Oats — 50 g — 190 kcal</li>'),
  });
});

it('finds the first words', () => {
  expect(firstLineOf('---\na: 1\n---\n\n**Buy** milk\nand eggs')).toBe('Buy milk');
  expect(firstLineOf('')).toBe('');
});

it('tells the language of a plan', () => {
  expect(languageOfText('ใส่ Oats 50 กรัม')).toBe('th');
  expect(languageOfText('Add 50 g')).toBe('en');
  expect(languageOfText('50')).toBeUndefined();
});
