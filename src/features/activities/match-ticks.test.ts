import { listTasks } from '@/features/markdown/list-tasks';
import { parseMarkdown } from '@/features/markdown/parse-markdown';

import { matchTicks, writtenTicks } from './match-ticks';

const readTasks = (markdown: string) => listTasks(parseMarkdown(markdown));
const tickedAt = new Date(1);
const now = new Date(2);

/** Ticks written as [x] in `before` stand for saved ticks. IDs are a, b, c… */
function match(before: string, after: string) {
  const oldTasks = readTasks(before);
  const oldItems = oldTasks.map(({ checked }, position) => ({
    id: 'abcdefgh'.charAt(position),
    position,
    checkedAt: checked ? tickedAt : null,
  }));
  const { items, lostTicks } = matchTicks({ oldTasks, oldItems, newTasks: readTasks(after), now });
  const summary = items.map(({ id = 'new', checkedAt }) => `${id}${checkedAt ? ' ticked' : ''}`);
  return { items, summary, lostTicks };
}

it('keeps ticks when steps are added, removed and reordered', () => {
  const { items, summary, lostTicks } = match(
    '- [x] garlic\n- [ ] pepper\n- [x] oil',
    '- [ ] oil\n- [ ] salt\n- [ ] garlic',
  );
  expect(summary).toEqual(['c ticked', 'new', 'a ticked']);
  expect(items[0]?.checkedAt).toEqual(tickedAt);
  expect(lostTicks).toBe(0);
});

it('ignores changes to formatting and spacing', () => {
  expect(match('- [x] Rest 3 minutes', '- [ ] Rest  **3 minutes**').summary).toEqual(['a ticked']);
});

it('does not guess when a step is reworded', () => {
  const { summary, lostTicks } = match(
    '- [x] 200 g chicken\n- [x] oil',
    '- [ ] 300 g chicken\n- [ ] oil',
  );
  expect(summary).toEqual(['new', 'b ticked']);
  expect(lostTicks).toBe(1);
});

it('counts removed ticks as lost, but not removed unticked steps', () => {
  expect(match('- [x] a\n- [ ] b\n- [ ] c', '- [ ] c').lostTicks).toBe(1);
});

it('pairs identical steps in order', () => {
  expect(
    match('- [x] squats\n- [ ] squats', '- [ ] squats\n- [ ] squats\n- [ ] squats').summary,
  ).toEqual(['a ticked', 'b', 'new']);
});

it('tells identical steps apart by section and parent', () => {
  const rounds = (first: string, second: string) =>
    `## Round 1\n- [${first}] squats\n## Round 2\n- [${second}] squats`;
  expect(match(rounds(' ', 'x'), rounds(' ', ' ')).summary).toEqual(['a', 'b ticked']);

  const nested = '- [ ] onion\n  - [ ] chop\n- [ ] carrot\n  - [x] chop';
  const swapped = '- [ ] carrot\n  - [ ] chop\n- [ ] onion\n  - [ ] chop';
  expect(match(nested, swapped).summary).toEqual(['c', 'd ticked', 'a', 'b']);
});

it('follows a step to another section only if its text is unique', () => {
  expect(match('## A\n- [x] rest', '## B\n- [ ] rest').summary).toEqual(['a ticked']);

  const { summary, lostTicks } = match('## A\n- [x] rest', '## B\n- [ ] rest\n## C\n- [ ] rest');
  expect(summary).toEqual(['new', 'new']);
  expect(lostTicks).toBe(1);
});

it('starts new steps as they are written', () => {
  const { items, summary } = match('- [ ] a', '- [x] a\n- [x] b');
  expect(summary).toEqual(['a', 'new ticked']);
  expect(items[1]?.checkedAt).toEqual(now);
});

it('ticks what the user wrote, and keeps the time of steps that were already ticked', () => {
  const oldTasks = readTasks('- [ ] a\n- [ ] b\n- [ ] c');
  const oldItems = ['a', 'b', 'c'].map((id, position) => ({
    id,
    position,
    checkedAt: id === 'c' ? null : tickedAt,
  }));
  const newTasks = readTasks('- [x] a\n- [ ] b\n- [x] c\n- [ ] d');
  expect(writtenTicks({ oldTasks, oldItems, newTasks, now })).toEqual([
    { id: 'a', checkedAt: tickedAt },
    { id: 'b', checkedAt: null },
    { id: 'c', checkedAt: now },
    { checkedAt: null },
  ]);
});
