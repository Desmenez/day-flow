import { listTasks } from '@/features/markdown/list-tasks';
import { parseMarkdown } from '@/features/markdown/parse-markdown';
import { splitCover } from '@/features/markdown/photo-text';
import { readTaskParts } from '@/features/markdown/plan-parts';

import { pictureAddress, takeAskedPictures } from './asked-pictures';

const answer = `![a glass of chocolate shake](picture)

Good for breakfast.

### Ingredients
- [ ] ![a bowl of rolled oats](picture) 🥣 Oats — 50 g — 190 kcal
- [ ] 🥛 ![a glass of milk](picture) Milk — 250 ml
- [ ] 💧 Water — 100 ml

### Steps
1. [ ] **Blend**
   Until smooth.`;

it('gives every picture its place, and keeps everything else', () => {
  const { markdown, pictures } = takeAskedPictures(answer);
  expect(pictures.map(({ words, size }) => [words, size])).toEqual([
    ['a glass of chocolate shake', 'cover'],
    ['a bowl of rolled oats', 'task'],
    ['a glass of milk', 'task'],
  ]);
  const [cover, oats, milk] = pictures.map(({ id }) => id);
  expect(splitCover(markdown).cover).toBe(cover);
  const rows = listTasks(parseMarkdown(markdown)).map(({ node }) => {
    const [line] = node.children;
    if (line?.type !== 'paragraph') throw new Error('No words');
    const { photo, emoji } = readTaskParts(line, 'items');
    return [photo, emoji];
  });
  expect(rows).toEqual([
    [oats, '🥣'],
    [milk, '🥛'],
    [undefined, '💧'],
    [undefined, undefined],
  ]);
  expect(markdown.replace(/!\[\]\(photo:\w+\)\s*/g, '')).toBe(
    answer.replace(/!\[[^\]]*\]\(picture\)\s*/g, ''),
  );
});

it('takes all out when the user wants none', () => {
  const { markdown, pictures } = takeAskedPictures(answer, false);
  expect(pictures).toEqual([]);
  expect(markdown).not.toMatch(/!\[|photo:|picture/);
  expect(markdown).toContain('- [ ] 🥣 Oats — 50 g — 190 kcal');
});

it('uses one picture for the same words, but not for a cover', () => {
  const { pictures } = takeAskedPictures(
    '![Oats](picture)\n\n- [ ] ![Oats](picture) A\n- [ ] ![ oats ](picture) B',
  );
  expect(pictures.map(({ size }) => size)).toEqual(['cover', 'task']);
  const again = takeAskedPictures('- [ ] ![oats](picture) C').pictures;
  expect(again[0]?.id).toBe(pictures[1]?.id);
  expect(again[0]?.id).toMatch(/^[0-9a-f]{16}$/);
});

it('puts a cover below the details of a template, also when it comes later', () => {
  const { markdown, pictures } = takeAskedPictures('---\ntitle: A\n---\n\nHi\n\n![oats](picture)');
  expect(markdown).toMatch(/^---\ntitle: A\n---\n/);
  expect(splitCover(markdown).cover).toBe(pictures[0]?.id);
});

it('leaves out what has no words, and more than can be made', () => {
  expect(takeAskedPictures('- [ ] ![](picture) A\n- [ ] ![123](picture) B')).toEqual({
    markdown: '- [ ] A\n- [ ] B',
    pictures: [],
  });
  const many = Array.from({ length: 30 }, (_, index) => `- [ ] ![food ${index}](picture) A`);
  const { markdown, pictures } = takeAskedPictures(many.join('\n'));
  expect(pictures).toHaveLength(12);
  expect(markdown).not.toContain('(picture)');
});

it('leaves other pictures alone', () => {
  const text = 'See ![x](https://a.co/picture) and ![y](picture.png)';
  expect(takeAskedPictures(text)).toEqual({ markdown: text, pictures: [] });
});

it('sends only plain words', () => {
  const [picture] = takeAskedPictures('- [ ] ![oats](picture)').pictures;
  const [odd] = takeAskedPictures('- [ ] ![a/../b?x=1&y=2 #z](picture) A').pictures;
  expect(picture && pictureAddress(picture)).toBe(
    'https://image.pollinations.ai/prompt/oats%2C%20realistic%20photo%2C%20plain%20light%20background?width=512&height=512&private=true&safe=true',
  );
  expect(odd?.words).toBe('a b x 1 y 2 z');
});
