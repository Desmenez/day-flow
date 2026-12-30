import { listTasks } from './list-tasks';
import { parseMarkdown } from './parse-markdown';
import { listPhotoIds, photoIdOf, splitCover, writeCover, writeTaskPhoto } from './photo-text';
import { readTaskParts, taskListKind } from './plan-parts';

const A = '0123456789abcdef';
const B = 'fedcba9876543210';
const plan = `Good for breakfast.

### Ingredients
- [x] 🥣 Oats — 50 g — 190 kcal
- [ ] **🥛 Milk** — 250 ml

### Steps
1. [ ] Pour
   Add the milk.`;

describe('cover', () => {
  it.each([
    ['a plan', plan],
    ['a plan with details above it', `---\nid: 1\n---\n\n# Smoothie\n${plan}`],
    ['details right above the text', `---\nid: 1\n---\nText`],
    ['Windows line ends', 'One\r\n\r\nTwo'],
    ['no text', ''],
  ])('is added, changed and removed without changing %s', (_name, markdown) => {
    const withA = writeCover(markdown, A);
    expect(splitCover(withA)).toEqual({ cover: A, text: markdown });
    const withB = writeCover(withA, B);
    expect(splitCover(withB)).toEqual({ cover: B, text: markdown });
    expect(writeCover(withB, undefined)).toBe(markdown);
  });

  it('can have its full width written with it', () => {
    expect(splitCover(`![](photo:${A} "100%")\n\nText`)).toEqual({ cover: A, text: 'Text' });
  });

  it('is only a wide picture of the user alone on the first line', () => {
    for (const text of [
      `![](photo:${A} "75%")`,
      `![](photo:${A} "50% left") Hi`,
      `![](https://a.co/x.jpg)`,
      `Hi ![](photo:${A})`,
      `Hi\n\n![](photo:${A})`,
    ]) {
      expect(splitCover(text)).toEqual({ text });
    }
  });
});

describe('task picture', () => {
  it('is added, changed and removed without changing anything else', () => {
    [0, 1, 2].forEach((position) => {
      const withA = writeTaskPhoto(plan, position, A);
      expect(listPhotoIds(withA)).toEqual([A]);
      expect(withA.replace(`![](photo:${A}) `, '')).toBe(plan);
      const withB = writeTaskPhoto(withA, position, B);
      expect(listPhotoIds(withB)).toEqual([B]);
      expect(writeTaskPhoto(withB, position, undefined)).toBe(plan);
    });
    expect(writeTaskPhoto(plan, 9, A)).toBe(plan);
  });

  it('keeps the words, the order and the ticks of every task', () => {
    const read = (markdown: string) =>
      listTasks(parseMarkdown(markdown)).map(({ text, checked, sections }) => [
        text,
        checked,
        sections,
      ]);
    const all = [0, 1, 2].reduce((text, position) => writeTaskPhoto(text, position, A), plan);
    expect(read(all)).toEqual(read(plan));
  });

  it('is found next to the other parts of the line', () => {
    const [list] = parseMarkdown(
      `- [ ] ![](photo:${A}) 🥣 Oats — 50 g — 190 kcal\n- [ ] ![](photo:${B})`,
    ).children;
    if (list?.type !== 'list') throw new Error('No list');
    expect(taskListKind(list)).toBe('items');
    const [oats, empty] = list.children.map(({ children: [line] }) => {
      if (line?.type !== 'paragraph') throw new Error('No line');
      return readTaskParts(line, 'items');
    });
    expect(oats).toMatchObject({ photo: A, emoji: '🥣', title: [{ value: 'Oats' }] });
    expect(empty).toEqual({ photo: B, title: [], detail: [] });
  });
});

it('accepts only its own addresses', () => {
  expect(photoIdOf(`photo:${A}`)).toBe(A);
  for (const url of ['photo:../../x', `photo:${A}0`, `PHOTO:${A}`, `https://a.co/photo:${A}`]) {
    expect(photoIdOf(url)).toBeUndefined();
  }
});
