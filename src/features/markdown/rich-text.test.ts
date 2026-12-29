import { listTasks } from './list-tasks';
import { parseMarkdown } from './parse-markdown';
import { readRichText, toRichText } from './rich-text';
import { fitsRichText } from './rich-text-limits';

const doc = (...lines: string[]) => `<html>\n${lines.join('\n')}\n</html>`;
const markdownOf = (...lines: string[]) => readRichText(doc(...lines)).markdown;
/** The way the editor writes letters outside ASCII. */
const encode = (text: string) =>
  [...text].map((c) => (c > '~' ? `&#${c.codePointAt(0)};` : c)).join('');

test('writes checkboxes, lists, headings and bold as Markdown', () => {
  expect(
    markdownOf(
      '<h2>Shopping</h2>',
      '<ul data-type="checkbox">',
      '<li>Milk</li>',
      '<li checked><b>Eggs</b></li>',
      '</ul>',
      '<ul>',
      '<li>Bags</li>',
      '</ul>',
      '<ol>',
      '<li>Pay</li>',
      '<li>Go <i>home</i></li>',
      '</ol>',
    ),
  ).toBe('## Shopping\n\n- [ ] Milk\n- [x] **Eggs**\n\n* Bags\n\n1. Pay\n2. Go *home*\n');
});

test('reads Thai and emoji', () => {
  expect(markdownOf(`<p>${encode('ซื้อ')}<b>${encode('นม')}</b>${encode('ที่ร้าน 🥛')}</p>`)).toBe(
    'ซื้อ**นม**ที่ร้าน 🥛\n',
  );
});

test('keeps lines together, and an empty line starts a new paragraph', () => {
  expect(markdownOf('<p>One</p>', '<p>Two</p>', '<br>', '<p>Three</p>')).toBe(
    'One\\\nTwo\n\nThree\n',
  );
});

test('leaves out empty steps and headings', () => {
  expect(
    markdownOf('<h2></h2>', '<ul data-type="checkbox">', '<li></li>', '<li>A</li>', '</ul>'),
  ).toBe('- [ ] A\n');
  expect(readRichText(doc('<br>'))).toEqual({ markdown: '', firstLine: '' });
  expect(readRichText('')).toEqual({ markdown: '', firstLine: '' });
});

test('moves spaces out of bold, where Markdown would show the stars', () => {
  expect(markdownOf('<p><b>Buy </b>milk<b> </b>now</p>')).toBe('**Buy** milk now\n');
});

test('gives the first words without formatting', () => {
  expect(readRichText(doc('<br>', '<p>Call <b>Mum</b> &amp; Dad</p>', '<p>B</p>')).firstLine).toBe(
    'Call Mum & Dad',
  );
});

// What the user sees in the editor must be what the activity shows and what opens again.
test.each([
  ['symbols that mean something in Markdown', '<p># 1. - [ ] *a* _b_ `c` [d](e) ~f~ | \\ !</p>'],
  ['a line that looks like a list', '<p>- milk</p>\n<p>1. eggs</p>\n<p>+ [x] tea</p>'],
  ['HTML typed as text', '<p>&lt;b&gt;x&lt;/b&gt; &amp;lt; a &amp; b</p>'],
  ['mixed formatting', '<p>a<b>b<i>c</i></b><i>d</i><s>e</s> <code>f*g</code></p>'],
  ['bold ending in a symbol', '<p><b>Milk!</b>now</p>'],
  ['bold in Thai', '<p>ซื้อ<b>นม (2)</b>ด้วย</p>'],
  [
    'links',
    '<p><a href="https://a.co/?b=1&amp;c=2">here</a> or <a href="https://a.co">https://a.co</a></p>',
  ],
  ['two paragraphs', '<p>a</p>\n<p>b</p>\n<br>\n<p>c</p>'],
  ['text after a list', '<ul>\n<li>a</li>\n</ul>\n<p>b</p>\n<h1>c</h1>\n<p>d</p>'],
  ['two lists of the same kind', '<ol>\n<li>a</li>\n</ol>\n<br>\n<ol>\n<li>b</li>\n</ol>'],
  ['a list of another kind next', '<ul>\n<li>a</li>\n</ul>\n<br>\n<ol>\n<li>b</li>\n</ol>'],
  [
    'checkboxes',
    '<ul data-type="checkbox">\n<li checked>- a</li>\n<li>[ ] b</li>\n<li>c # d</li>\n</ul>',
  ],
])('opens again exactly as it was written: %s', (_name, html) => {
  const { markdown } = readRichText(doc(html));
  const checked = listTasks(parseMarkdown(markdown)).map((task) => task.checked);
  expect(toRichText(markdown, checked)).toBe(doc(html));
});

test('opens with the current ticks, not the written ones', () => {
  expect(toRichText('- [ ] a\n- [x] b\n', [true, false])).toBe(
    doc('<ul data-type="checkbox">', '<li checked>a</li>', '<li>b</li>', '</ul>'),
  );
  expect(toRichText('', [])).toBe('');
});

test('keeps the words of anything the editor has no style for', () => {
  expect(toRichText('> quoted\n\n- a\n  - b\n', [])).toBe(
    doc('<p>quoted</p>', '<ul>', '<li>a b</li>', '</ul>'),
  );
});

describe('fitsRichText', () => {
  it.each([
    '',
    '# Hi\n\nSome **bold** and *thin* [link](https://a.b)\\\nnext line',
    '- a\n- b\n\n1. c\n2. d\n\n- [ ] e\n- [x] `f`',
  ])('accepts what the editor can write: %j', (markdown) => {
    expect(fitsRichText(markdown)).toBe(true);
  });

  it.each([
    '| a |\n| - |\n| b |',
    '- a\n  - b',
    '- [ ] a\n- b',
    '- a\n\n  more',
    '3. c',
    '1. [ ] c',
    '![photo](a.jpg)',
    '> quote',
    '```\ncode\n```',
    '* * *',
    '---\ntitle: a\n---\nText',
    'a <b>b</b>',
    '- a\\\n  b',
    '- [ ] **a**\n  b',
    'a\nb',
    '**a\\\nb**',
    '[a](https://b.c "title")',
  ])('sees that this would change: %j', (markdown) => {
    expect(fitsRichText(markdown)).toBe(false);
  });
});
