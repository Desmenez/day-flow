import { getReadyTemplates } from '@/features/templates/ready/ready-templates';

import { listTasks } from '../list-tasks';
import { listMiniApps } from '../mini-app';
import { parseMarkdown } from '../parse-markdown';
import { splitCover } from '../photo-text';
import {
  changeBlock,
  changeRow,
  newId,
  newRow,
  type Block,
  type BlockContent,
  type Row,
  type TasksBlock,
} from './block';
import { changePlain, readPlain, toOneParagraph, writePlain } from './inline-text';
import { readDoc, type Doc } from './read-blocks';
import { changeTitleLine, writeBlock, writeDoc } from './write-blocks';

const A = '0123456789abcdef';
const B = 'fedcba9876543210';

const READY = (['en', 'th'] as const).flatMap((language) =>
  getReadyTemplates(language).map(({ input }) => [input.title, input.markdown] as const),
);

/** Everything a text can have, also what the editor has no fields for. */
const STRANGE = `---
title: Odd
---

# Odd plan

Setext heading
--------------

First line
second line  
third **line** with [a link](https://a.co "x") and [ref][1].

* one
* two
+ three

1) first
2) second

7. seven
8. eight

- [ ] parent
  - [x] child
    deeper

  a paragraph
- [x] other

  \`\`\`js
  const a = 1;
  \`\`\`

    indented code

> quote
> more
>
> - list

| a | b |
|:-:|--:|
| 1 \\| 2 | **x** |
| only |

<div>html</div>

![](photo:${A})

![](photo:${B} "40% right") Beside **it**
goes on

![mine](https://a.co/x.png "My title")

🌐 weather: Chiang Mai
🌐 map: Doi Suthep

A[^1] note.

[^1]: The note.

[1]: https://b.co

***
Last line   


`;

const kinds = (doc: Doc) => doc.blocks.map(({ kind }) => kind);
const add = (content: BlockContent): Block => ({ ...content, id: newId() }) as Block;
const withBlocks = (blocks: Block[]): Doc => ({ start: '', blocks, end: '' });
const reread = (blocks: Block[]) => readDoc(writeDoc(withBlocks(blocks)));
const tasksOf = (markdown: string) =>
  listTasks(parseMarkdown(markdown)).map(({ text, checked }) => `${checked} ${text}`);

describe('opening and saving', () => {
  it.each<readonly [string, string]>([
    ...READY,
    ['odd', STRANGE],
    ['Odd plan', STRANGE],
    ['', ''],
    ['', '\n\n '],
  ])('changes nothing in "%s"', (title, markdown) => {
    expect(writeDoc(readDoc(markdown, title))).toBe(markdown);
  });

  it('keeps Windows line ends', () => {
    const markdown = STRANGE.replace(/\n/g, '\r\n');
    expect(writeDoc(readDoc(markdown))).toBe(markdown);
  });

  it('knows every part of the ready-made templates', () => {
    for (const [title, markdown] of READY) {
      expect([title, kinds(readDoc(markdown))]).not.toContain('kept');
    }
  });
});

describe('moving', () => {
  it.each<readonly [string, string]>([...READY, ['odd', STRANGE]])(
    'loses nothing of "%s"',
    (_title, markdown) => {
      const doc = readDoc(markdown);
      const parts = doc.blocks.map(writeBlock);
      const turned = [
        [...doc.blocks].reverse(),
        ...doc.blocks.map((_block, index) => [
          ...doc.blocks.slice(index),
          ...doc.blocks.slice(0, index),
        ]),
      ];
      for (const blocks of turned) {
        const written = writeDoc({ ...doc, blocks });
        // Only the sign of a list can change, so that two lists don't become one.
        const plain = (text: string) => text.replace(/^(?:[-*+]|\d+[.)]) /gm, '');
        for (const part of parts) {
          if (!/^(?: {4}|\t)/.test(part)) expect(plain(written)).toContain(plain(part));
        }
        const read = readDoc(written);
        expect(tasksOf(written).sort()).toEqual(tasksOf(markdown).sort());
        expect(
          listMiniApps(written)
            .map(({ code }) => code)
            .sort(),
        ).toEqual(
          listMiniApps(markdown)
            .map(({ code }) => code)
            .sort(),
        );
        // A heading can come to stand above a list, and then both are one card.
        const sorted = (list: string[]) => list.filter((kind) => kind !== 'heading').sort();
        if (markdown !== STRANGE) expect(sorted(kinds(read))).toEqual(sorted(kinds(doc)));
      }
    },
  );

  it('keeps two lists apart', () => {
    const doc = readDoc('- [ ] a\n\nText\n\n- [ ] b\n\nMore\n\n1. c\n\nEnd\n\n1. d');
    const [a, text, b, more, c, end, d] = doc.blocks as [
      Block,
      Block,
      Block,
      Block,
      Block,
      Block,
      Block,
    ];
    expect(kinds(reread([a, b, text, c, d, more, end]))).toEqual([
      'tasks',
      'tasks',
      'text',
      'text',
      'text',
      'text',
      'text',
    ]);
  });

  it('never makes a line the start of the details of a file', () => {
    const doc = readDoc('a: 1\n\n---\n\nb: 2\n\n---');
    const [first, line, ...others] = doc.blocks;
    if (!first || !line) throw new Error('Nothing was read');
    const written = writeDoc({ ...doc, blocks: [line, first, ...others] });
    expect(written).toBe('***\n\na: 1\n\nb: 2\n\n---');
    expect(readDoc(written).blocks.map(({ kind }) => kind)).toEqual([
      'line',
      'text',
      'text',
      'line',
    ]);
  });

  it('makes a photo that is moved to the top the cover, unless it is smaller', () => {
    const doc = readDoc(`Text\n\n![](photo:${A})`);
    const written = writeDoc({ ...doc, blocks: [...doc.blocks].reverse() });
    expect(written).toBe(`![](photo:${A})\n\nText`);
    expect(splitCover(written).cover).toBe(A);

    const small = readDoc(`Text\n\n![](photo:${A} "75%")`);
    const moved = writeDoc({ ...small, blocks: [...small.blocks].reverse() });
    expect(splitCover(moved)).toEqual({ text: moved });
    expect(readDoc(moved).blocks[0]).toMatchObject({ kind: 'photo', width: 75 });
  });
});

describe('a list of steps or ingredients', () => {
  const markdown = `### Steps
- [x] 🥛 **Pour**
  Add the **cold** milk.
- [ ] ![](photo:${A}) Mix
  30 seconds.`;
  const block = readDoc(markdown).blocks[0] as TasksBlock;
  const [pour, mix] = block.rows as [TasksBlock['rows'][number], TasksBlock['rows'][number]];

  it('is read with its heading', () => {
    expect(block).toMatchObject({ kind: 'tasks', list: 'steps', title: { markdown: 'Steps' } });
    expect(pour).toMatchObject({ checked: true, emoji: '🥛', name: '**Pour**' });
    expect(pour.detail).toBe('Add the **cold** milk.');
    expect(mix).toMatchObject({ photo: A, name: 'Mix', detail: '30 seconds.' });
  });

  it('writes only the changed row anew', () => {
    const rows = [mix, changeRow(pour, { name: changePlain(pour.name, 'Pour slowly') })];
    expect(writeBlock(changeBlock(block, { rows }))).toBe(`### Steps
- [ ] ![](photo:${A}) Mix
  30 seconds.
- [x] 🥛 **Pour slowly**
  Add the **cold** milk.`);
  });

  it('keeps lists inside a row, also in an indented list', () => {
    const doc = readDoc('  - [ ] a\n    - [ ] inner\n      more\n  - [ ] b');
    const tasks = doc.blocks[0] as TasksBlock;
    const [a, b] = tasks.rows as [TasksBlock['rows'][number], TasksBlock['rows'][number]];
    const rows = [b, changeRow(a, { name: 'A' })];
    expect(writeBlock(changeBlock(tasks, { rows }))).toBe(
      '- [ ] b\n- [ ] A\n  - [ ] inner\n    more',
    );
  });

  const rowsOf = (text: string) => {
    const tasks = readDoc(text).blocks[0] as TasksBlock;
    const write = (rows: TasksBlock['rows']) => writeBlock(changeBlock(tasks, { rows }));
    return { rows: tasks.rows, write };
  };

  it('is the same row again when what was typed is taken back', () => {
    const { rows, write } = rowsOf('1. [ ] See https://a.co now\n\n2. [x]   b\n   more');
    for (const row of rows) {
      const typed = changeRow(row, { name: 'x', detail: 'y' }, row);
      expect(typed).not.toBe(row);
      expect(changeRow(typed, { name: row.name, detail: row.detail }, row)).toBe(row);
    }
    expect(write([...rows])).toBe('1. [ ] See https://a.co now\n\n2. [x]   b\n   more');
  });

  it('keeps counting, and keeps the empty lines between rows', () => {
    const { rows, write } = rowsOf('2) [ ] a\n\n3) [ ] b\n\n4) [ ] c');
    const [a, b, c] = rows as [Row, Row, Row];
    expect(write([a, changeRow(b, { name: 'B' }), c])).toBe('2) [ ] a\n\n3) [ ] B\n\n4) [ ] c');
    expect(write([c, a, newRow({ name: 'd' })])).toBe('2) [ ] c\n\n3) [ ] a\n\n4) [ ] d');
  });

  it('keeps numbers that are all the same', () => {
    const { rows, write } = rowsOf('1. [ ] a\n1. [ ] b');
    expect(write([...rows, newRow({ name: 'c' })])).toBe('1. [ ] a\n1. [ ] b\n1. [ ] c');
  });

  it('keeps what is inside a row there when its number gets longer or shorter', () => {
    const { rows, write } = rowsOf(
      '9. [ ] a\n   more\n   - [ ] inner\n\n     deep\n10. [ ] b\n    - [ ] other',
    );
    const [a, b] = rows as [Row, Row];
    const inner = '- [ ] inner\n\n     deep'.replace('     ', '      ');
    expect(write([b, a])).toBe(`9. [ ] b\n   - [ ] other\n10. [ ] a\n    more\n    ${inner}`);
    expect(write([b, changeRow(a, { name: 'A' })])).toBe(
      `9. [ ] b\n   - [ ] other\n10. [ ] A\n    more\n    ${inner}`,
    );
  });

  it('reads back what was typed, with any signs in it', () => {
    const names = ['1. *Stir*', '# 50 % — more | less', '- [x] box', 'ใส่น้ำ_แข็ง_', '<b>a</b>'];
    for (const name of names) {
      const rows = [
        newRow({ emoji: '🍚', name: writePlain(name), amount: '1 ถ้วย', value: '10 kcal' }),
      ];
      const made = add({ kind: 'tasks', list: 'items', marker: '-', rows });
      const [read] = reread([made]).blocks as [TasksBlock];
      expect(read.list).toBe('items');
      expect(read.rows).toHaveLength(1);
      expect(read.rows[0]).toMatchObject({ emoji: '🍚', amount: '1 ถ้วย', value: '10 kcal' });
      expect(readPlain(read.rows[0]?.name ?? '')).toBe(
        name.replace('—', '–').replace(' | ', ' / '),
      );
      const step = newRow({ name: writePlain(name), detail: writePlain(name) });
      const steps = add({
        kind: 'tasks',
        list: 'steps',
        title: { depth: 3, markdown: 'วิธีทำ' },
        marker: '-',
        rows: [step],
      });
      const [again] = reread([steps]).blocks as [TasksBlock];
      expect(again.list).toBe('steps');
      expect(readPlain(again.rows[0]?.name ?? '')).toBe(name);
      expect(readPlain(again.rows[0]?.detail ?? '')).toBe(name);
    }
  });

  it('leaves out rows with nothing in them', () => {
    const rows = [newRow(), newRow({ name: 'a' }), newRow({ detail: 'only this' })];
    const made = add({ kind: 'tasks', list: 'plain', marker: '-', rows });
    expect(writeBlock(made)).toBe('- [ ] a\n- [ ] only this');
    expect(
      writeDoc(withBlocks([add({ kind: 'tasks', list: 'plain', marker: '-', rows: [] })])),
    ).toBe('');
  });
});

describe('the other parts', () => {
  it('keeps the signs of a table cell, and formatting of the others', () => {
    const doc = readDoc('| a | **b** |\n|:-:|---|\n| 1 \\| 2 | x |');
    const [table] = doc.blocks;
    if (table?.kind !== 'table') throw new Error('No table');
    const cells = table.cells.map((row) => [...row]);
    cells[1]?.splice(1, 1, writePlain('y | z'));
    const written = writeBlock(changeBlock(table, { cells }));
    expect(written).toBe('| a | **b** |\n| :-: | --- |\n| 1 \\| 2 | y \\| z |');
    const [read] = readDoc(written).blocks;
    expect(read?.kind === 'table' && read.cells[1]?.map(readPlain)).toEqual(['1 | 2', 'y | z']);
  });

  it('writes a photo with its size, its side and the words beside it', () => {
    const photo = { kind: 'photo', url: `photo:${A}`, alt: '', width: 50, side: 'left' } as const;
    const text = 'Ripe **bananas**\n\nare sweet';
    const [first, second] = reread([
      add({ ...photo, text }),
      add({ ...photo, width: 75, side: 'center', text: '' }),
    ]).blocks;
    expect(first).toMatchObject({ ...photo, text: 'Ripe **bananas**\\\nare sweet' });
    expect(second).toMatchObject({ width: 75, side: 'center', text: '' });
  });

  it('reads two online parts of one paragraph as two', () => {
    const doc = readDoc('🌐 weather: Chiang Mai  \n🌐 map: Doi Suthep');
    expect(kinds(doc)).toEqual(['online', 'online']);
    expect(writeDoc({ ...doc, blocks: [...doc.blocks].reverse() })).toBe(
      '🌐 map: Doi Suthep\n\n🌐 weather: Chiang Mai',
    );
  });

  it('writes facts, quotes, headings and lines', () => {
    const made = reread([
      add({ kind: 'facts', facts: ['⏱️ 10 min', '2 · 3 servings', ''] }),
      add({ kind: 'heading', depth: 3, markdown: 'Tips' }),
      add({ kind: 'text', style: 'quote', markdown: 'One\n\nTwo' }),
      add({ kind: 'line' }),
    ]);
    expect(writeDoc(made)).toBe('⏱️ 10 min · 2 3 servings\n\n### Tips\n\n> One\n> \n> Two\n\n---');
    expect(kinds(made)).toEqual(['facts', 'heading', 'text', 'line']);
  });

  it('keeps the code of a mini app when it gets another name', () => {
    const doc = readDoc('```html mini app: Timer\n<p>1</p>\n```');
    const [app] = doc.blocks;
    if (app?.kind !== 'app') throw new Error('No mini app');
    expect(listMiniApps(writeBlock(changeBlock(app, { title: 'Eggs' })))).toEqual([
      { title: 'Eggs', code: '<p>1</p>' },
    ]);
  });
});

it('changes a heading that repeats the title', () => {
  const doc = readDoc('# Curry\n\nText', 'Curry');
  expect(kinds(doc)).toEqual(['text']);
  expect(writeDoc(changeTitleLine(doc, 'Red $& curry'))).toBe('# Red $& curry\n\nText');
});

it('changes words and keeps their look', () => {
  expect(changePlain('**Pour**', 'Mix')).toBe('**Mix**');
  expect(changePlain('[Shop](https://a.co)', 'Store')).toBe('[Store](https://a.co)');
  expect(changePlain('a **b**', 'a b')).toBe('a **b**');
  expect(changePlain('a **b**', ' ')).toBe('');
  expect(readPlain('1. a **b**')).toBe('1. a b');
  expect(toOneParagraph('One\n\n- a\n- b')).toBe('One\\\n• a\\\n• b');
});
