import type {
  Block,
  PhotoBlock,
  TableBlock,
  TasksBlock,
  TextBlock,
} from '@/features/markdown/blocks/block';
import { changeBlock } from '@/features/markdown/blocks/block';
import { readDoc } from '@/features/markdown/blocks/read-blocks';
import { writeDoc } from '@/features/markdown/blocks/write-blocks';
import { splitCover } from '@/features/markdown/photo-text';

import {
  addNutrient,
  beginHistory,
  changeBlocks,
  changeCell,
  changeDraft,
  changeLook,
  changePhotoLook,
  changeTable,
  copyBlock,
  insertBelow,
  listNutrients,
  makeBlock,
  markdownOf,
  moveItem,
  putBelow,
  putBeside,
  removeNutrient,
  settleBlock,
  takeCover,
  textOf,
  undo,
  withoutEmptyNutrients,
  type Draft,
} from './editor-state';

const A = '0123456789abcdef';
const words = {
  steps: 'วิธีทำ',
  items: 'Ingredients',
  nutrition: 'Nutrition',
  energy: 'Energy',
  protein: 'Protein',
  carbs: 'Carbs',
  fat: 'Fat',
  facts: ['⏱️ 10 min', '🍽️ 1 serving'],
  columns: ['Day', 'What'],
};
const blocksOf = (markdown: string) => readDoc(markdown).blocks;
const write = (blocks: Block[]) => writeDoc({ start: '', blocks, end: '' });
const draftOf = (markdown: string, title = 'Plan'): Draft => ({
  title,
  categories: { categoryId: 'other' },
  doc: readDoc(markdown, title),
});
const first = <T extends Block>(blocks: Block[]) => blocks[0] as T;

describe('undo', () => {
  it('takes back one step at a time, and typing in one place as one', () => {
    const start = beginHistory(draftOf('A'));
    const typed = ['B', 'Bo', 'Bob'].reduce(
      (history, title) => changeDraft(history, (draft) => ({ ...draft, title }), 'title'),
      start,
    );
    const moved = changeDraft(typed, (draft) => ({ ...draft, categories: { categoryId: 'work' } }));
    expect(moved.past).toHaveLength(2);
    const once = undo(moved);
    expect(once.now).toMatchObject({ title: 'Bob', categories: { categoryId: 'other' } });
    // The same object as at the start, so nothing counts as changed.
    expect(undo(once).now).toBe(start.now);
    expect(undo(undo(once)).now).toBe(start.now);
  });

  it('has no step if nothing changed', () => {
    const start = beginHistory(draftOf('A'));
    expect(changeDraft(start, (draft) => changeBlocks(draft, (blocks) => blocks))).toBe(start);
    // A new list of the same parts.
    expect(changeDraft(start, (draft) => changeBlocks(draft, (blocks) => [...blocks]))).toBe(start);
  });

  it('writes the text as it was after undoing', () => {
    const markdown = '### Steps\n* [ ] a\n  b\n\n\nText';
    const start = beginHistory(draftOf(markdown));
    const moved = changeDraft(start, (draft) =>
      changeBlocks(draft, (blocks) => moveItem(blocks, 0, 1)),
    );
    expect(markdownOf(moved.now, 'Plan')).toBe('Text\n\n### Steps\n* [ ] a\n  b');
    expect(markdownOf(undo(moved).now, 'Plan')).toBe(markdown);
  });
});

it('writes the cover and the title in the text', () => {
  const draft = { ...draftOf('# Plan\n\nText'), cover: A };
  const markdown = markdownOf(draft, 'New');
  expect(markdown).toBe(`![](photo:${A})\n\n# New\n\nText`);
  expect(splitCover(markdown).cover).toBe(A);
});

describe('a wide photo at the top', () => {
  const B = 'fedcba9876543210';
  const photo = (id: string, look = '') => `![](photo:${id}${look})`;

  it('is saved as the cover', () => {
    const draft = draftOf(`${photo(A, ' "100%"')}\n\nText`);
    expect(markdownOf(draft, 'Plan')).toBe(`${photo(A)}\n\nText`);
    expect(takeCover(draft)).toMatchObject({ cover: A, doc: { blocks: [{ markdown: 'Text' }] } });
  });

  it('is the cover also below the heading that repeats the title', () => {
    const draft = draftOf(`# Plan\n\n${photo(A)}\n\nText`);
    const markdown = markdownOf(draft, 'Plan');
    expect(markdown).toBe(`${photo(A)}\n\n# Plan\n\nText`);
    expect(splitCover(markdown).cover).toBe(A);
    // Editing as .md shows it where it was.
    expect(textOf(draft, 'Plan')).toBe(`# Plan\n\n${photo(A)}\n\nText`);
  });

  it('stays below a cover that is there already, also after opening it again', () => {
    for (const look of ['', ' "100%"']) {
      const below = `${photo(B, look)}\n\nText`;
      const markdown = markdownOf({ ...draftOf(below), cover: A }, 'Plan');
      expect(markdown).toBe(`${photo(A)}\n\n${below}`);
      expect(splitCover(markdown)).toEqual({ cover: A, text: below });
    }
  });

  it('stays a part if it is smaller, has words beside it or is from a website', () => {
    for (const top of [
      photo(A, ' "75%"'),
      `${photo(A, ' "50% left"')} Hi`,
      '![](https://a.co/x.jpg)',
    ]) {
      const draft = draftOf(`${top}\n\nText`);
      expect(takeCover(draft)).toBe(draft);
      expect(markdownOf(draft, 'Plan')).toBe(`${top}\n\nText`);
    }
  });
});

describe('blocks', () => {
  it('move, copy and are added below another', () => {
    const blocks = blocksOf('a\n\nb\n\n- [ ] c');
    expect(write(moveItem(blocks, 2, 0))).toBe('- [ ] c\n\na\n\nb');
    expect(moveItem(blocks, 0, 3)).toBe(blocks);
    const [a, , c] = blocks as [Block, Block, Block];
    const copy = copyBlock(c) as TasksBlock;
    expect(copy.rows[0]?.id).not.toBe((c as TasksBlock).rows[0]?.id);
    expect(write(insertBelow(blocks, a.id, copy))).toBe('a\n\n- [ ] c\n\nb\n\n- [ ] c');
    expect(write(insertBelow(blocks, undefined, { ...a, id: 'x' }))).toBe('a\n\nb\n\n- [ ] c\n\na');
  });

  it('become what was typed', () => {
    const blocks = blocksOf('a\n\nend');
    const text = first<TextBlock>(blocks);
    const type = (markdown: string) =>
      settleBlock([changeBlock(text, { markdown }), ...blocks.slice(1)], text.id);
    expect(type('One\n\nTwo\n\n- x').map(({ kind }) => kind)).toEqual(Array(4).fill('text'));
    expect(type('One\n\nTwo')[0]?.id).toBe(text.id);
    expect(type('5 min · easy')[0]).toMatchObject({ kind: 'facts', id: text.id });
    expect(type(' ')).toHaveLength(1);
    expect(settleBlock(blocks, text.id)).toBe(blocks);
    expect(write(type('One\n\nTwo'))).toBe('One\n\nTwo\n\nend');
  });

  it('can change between text, heading and tip', () => {
    const text = first<TextBlock>(blocksOf('One **two**  \nthree'));
    const heading = changeLook(text, 'heading');
    expect(write([heading])).toBe('### One **two** three');
    expect(write([changeLook(text, 'quote')])).toBe('> One **two**\\\n> three');
    expect(changeLook(text, 'text')).toBe(text);
  });
});

describe('photos', () => {
  const blocks = blocksOf(`![](photo:${A} "75%")\n\nRipe **ones**\n\nEnd`);
  const photo = first<PhotoBlock>(blocks);

  it('take the words below beside them, and give them back', () => {
    const beside = putBeside(blocks, photo);
    expect(write(beside)).toBe(`![](photo:${A} "50% left") Ripe **ones**\n\nEnd`);
    expect(write(putBelow(beside, first(beside)))).toBe(
      `![](photo:${A} "50% left")\n\nRipe **ones**\n\nEnd`,
    );
  });

  it('take the words above if there are none below', () => {
    const [text, own] = blocksOf(`Ripe **ones**\n\n![](photo:${A})\n\n- [ ] End`);
    const blocks = [text!, own!];
    expect(write(putBeside(blocks, own as PhotoBlock))).toBe(
      `![](photo:${A} "50% left") Ripe **ones**`,
    );
  });

  it('move the words below if there is no room beside them', () => {
    const beside = putBeside(blocks, photo);
    for (const look of [{ width: 80 }, { side: 'center' }] as const) {
      expect(changePhotoLook(beside, first(beside), look)).toHaveLength(3);
    }
    expect(changePhotoLook(beside, first(beside), { side: 'right' })).toHaveLength(2);
  });
});

describe('tables', () => {
  it('get and lose rows and columns, but never the last', () => {
    const table = first<TableBlock>(blocksOf('| a |\n|---|\n| b |'));
    expect(changeTable(table, 'removeRow')).toBe(table);
    expect(changeTable(table, 'removeColumn')).toBe(table);
    const larger = changeTable(changeTable(table, 'addRow'), 'addColumn');
    expect(larger.cells).toEqual([
      ['a', ''],
      ['b', ''],
      ['', ''],
    ]);
    const back = changeTable(changeTable(larger, 'removeRow'), 'removeColumn');
    expect(back.cells).toEqual(table.cells);
  });

  it.each([
    ['| Energy | Protein | Fat |\n|---|---|---|\n| 1 kcal | 2 g | 3 g |', 3],
    [
      '| Per serving | Amount |\n|---|---|\n| พลังงาน | 1 kcal |\n| โปรตีน | 2 g |\n| Salt | 3 g |',
      3,
    ],
  ])('list nutrients whichever way they are written', (markdown, count) => {
    const table = first<TableBlock>(blocksOf(markdown));
    expect(table.isNutrition).toBe(true);
    const nutrients = listNutrients(table);
    expect(nutrients).toHaveLength(count);
    expect(nutrients.map(({ amount: [row, column] }) => table.cells[row]?.[column])).toEqual([
      '1 kcal',
      '2 g',
      '3 g',
    ]);
    const more = addNutrient(table);
    const added = listNutrients(more)[count];
    if (!added) throw new Error('Nothing was added');
    expect(withoutEmptyNutrients(more).cells).toEqual(table.cells);
    expect(withoutEmptyNutrients(table)).toBe(table);
    const named = changeCell(more, added.name[0], added.name[1], 'Fibre');
    expect(listNutrients(removeNutrient(named, added))).toHaveLength(count);
    expect(removeNutrient(named, added).cells).toEqual(table.cells);
  });
});

it('makes new parts that are read back as the same kind', () => {
  const kinds = ['steps', 'items', 'nutrition', 'facts', 'table', 'line'] as const;
  for (const kind of kinds) {
    const block = makeBlock(kind, words);
    if (block.kind === 'tasks') {
      const [row] = block.rows;
      if (row) Object.assign(row, { name: 'x', amount: kind === 'items' ? '1 g' : '', detail: '' });
      if (row && kind === 'steps') row.detail = 'how';
    }
    const [read] = blocksOf(write([block]));
    expect(read?.kind).toBe(block.kind);
    if (read?.kind === 'tasks') expect(read.list).toBe(kind);
    if (read?.kind === 'table') expect(read.isNutrition).toBe(kind === 'nutrition');
  }
  expect(
    write(
      (['text', 'heading', 'quote', 'checklist'] as const).map((kind) => makeBlock(kind, words)),
    ),
  ).toBe('');
});
