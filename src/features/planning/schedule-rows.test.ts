import type { ActivitySummary } from '@/db/repositories/activity-repository';

import { parseMarkdown } from '@/features/markdown/parse-markdown';

import { readAnswer } from './read-answer';
import {
  findRowOverlaps,
  findRowProblem,
  firstPlanOf,
  markDuplicates,
  previewOf,
  rowsRange,
  toRow,
  type RowContext,
  type ScheduleRow,
} from './schedule-rows';

const timeZone = 'Asia/Bangkok';
// Tuesday, 10:32 in Bangkok.
const now = new Date('2026-12-29T03:32:00Z');
const context: RowContext = {
  now,
  timeZone,
  answerZone: timeZone,
  findCategoryId: (name) => ['exercise', 'cooking'].find((id) => id === name.toLowerCase()),
  templates: [
    { id: 'curry', title: 'Green curry', categoryId: 'cooking', durationMinutes: 45 },
    { id: 'a', title: 'Twice', categoryId: 'other', durationMinutes: null },
    { id: 'b', title: 'twice', categoryId: 'other', durationMinutes: null },
  ],
  untitled: 'New activity',
  wantsPictures: true,
  wantsMiniApps: true,
  wantsOnline: true,
};

const rowsFrom = (text: string, changes: Partial<RowContext> = {}): ScheduleRow[] => {
  const answer = readAnswer(`dayflow: schedule 1\n${text}\nend of schedule`);
  if (answer.problem) throw new Error(answer.problem);
  return answer.activities.map((item, index) =>
    toRow(item, `${index}`, { ...context, ...changes }),
  );
};
const rowFrom = (text: string, changes?: Partial<RowContext>): ScheduleRow => {
  const [row] = rowsFrom(text, changes);
  if (!row) throw new Error('No row');
  return row;
};
const at = (date: string, start = '06:30', end = '07:15') =>
  `date: ${date}\nstart: ${start}\nend: ${end}`;
const kinds = ({ notes }: ScheduleRow) => notes.map(({ kind }) => kind);

it('plans the two examples of the plan', () => {
  const [run, clean] = rowsFrom(
    `## Run\n${at('2026-12-30 Wed')}\ncategory: exercise\n- [ ] Warm up\n` +
      `## Clean\n${at('2027-01-02 Sat', '10:00', '11:00')}\nrepeat: weekly sat`,
  );
  expect(run).toMatchObject({
    content: { kind: 'own', title: 'Run', categoryId: 'exercise', markdown: '- [ ] Warm up' },
    choice: {
      plan: { start: '2026-12-30T06:30', end: '2026-12-30T07:15', timeZone },
      reminder: 10,
      repeat: null,
    },
    notes: [],
    isChosen: true,
  });
  expect(clean?.choice).toEqual({
    plan: { start: '2027-01-02T10:00', end: '2027-01-02T11:00', timeZone },
    reminder: 10,
    repeat: { pattern: { unit: 'week', interval: 1, weekdays: [6] }, endDate: null },
  });

  const thai = rowFrom(`## ทำกับข้าว\n${at('30 ธ.ค. 2569', '18.00', '19.00')}\nreminder: 30`);
  expect(thai).toMatchObject({
    content: { title: 'ทำกับข้าว' },
    choice: { plan: { start: '2026-12-30T18:00', end: '2026-12-30T19:00' }, reminder: 30 },
    isChosen: true,
  });
});

it('ends after midnight on the next day', () => {
  const { choice } = rowFrom(`## Party\n${at('2026-12-31', '22:00', '01:00')}`);
  expect(choice.plan.end).toBe('2027-01-01T01:00');
  expect(rowFrom(`## a\n${at('2026-12-31', '22:00', '24:00')}`).choice.plan.end).toBe(
    '2027-01-01T00:00',
  );
});

it('asks for a date or time that is not clear', () => {
  const noDate = rowFrom(`## a\n${at('05/01/2027')}\nrepeat: weekly`);
  expect(noDate).toMatchObject({ missing: 'date', isChosen: false });
  expect(noDate.choice.plan.start.slice(11)).toBe('06:30');
  expect(noDate.choice.repeat).not.toBeNull();
  expect(rowFrom(`## a\n${at('2026-12-30', 'evening')}`).missing).toBe('time');
  expect(rowFrom('## a\ndate: 2026-12-30\nstart: 06:30').missing).toBe('time');
  expect(findRowProblem(noDate, now)).toBe('date');
});

it('finds times that are over and repeats without dates', () => {
  const problem = (text: string) => findRowProblem(rowFrom(`## a\n${text}`), now);
  expect(problem(at('2026-12-29', '08:00', '09:00'))).toBe('over');
  expect(problem(at('2026-12-29', '10:00', '11:00'))).toBeUndefined();
  expect(problem(at('2026-12-30', '08:00', '08:00'))).toBe('noLength');
  expect(problem(`${at('2026-12-30')}\nrepeat: daily\nuntil: 2026-12-29`)).toBe('noDates');
  expect(problem(`${at('2026-12-28')}\nrepeat: daily`)).toBeUndefined();
});

it.each([
  ['weekday', at('2026-12-30 Thu')],
  ['far', at('2028-12-30')],
  ['repeat', `${at('2026-12-30')}\nrepeat: monthly first mon`],
  ['repeat', `${at('2026-12-30')}\nrepeat: daily\nuntil: soon`],
  ['noTemplate', `${at('2026-12-30')}\ntemplate: Red curry`],
  ['manyTemplates', `${at('2026-12-30')}\ntemplate: Twice`],
])('leaves the choice to the user with a note about "%s"', (kind, text) => {
  const row = rowFrom(`## a\n${text}`);
  expect(kinds(row)).toEqual([kind]);
  expect(row.isChosen).toBe(false);
});

it('still chooses one with a small problem', () => {
  const row = rowFrom(`## a\n${at('2026-12-30')}\ncategory: sport\nreminder: 15`);
  expect(row).toMatchObject({ isChosen: true, content: { categoryId: 'other' } });
  expect(row.choice.reminder).toBe(10);
  expect(row.notes).toEqual([{ kind: 'category', name: 'sport' }, { kind: 'reminder' }]);
  expect(rowFrom(`## a\n${at('2026-12-30')}\nreminder: none`).choice.reminder).toBeNull();
});

it('uses a template by its name, and its length if there is no end', () => {
  const row = rowFrom('## Dinner\ndate: 2026-12-30\nstart: 18:00\ntemplate: green Curry\n- [ ] x');
  expect(row.content).toEqual({
    kind: 'template',
    id: 'curry',
    title: 'Green curry',
    categoryId: 'cooking',
  });
  expect(row.choice.plan.end).toBe('2026-12-30T18:45');
  expect(row).toMatchObject({ missing: undefined, notes: [], isChosen: true });
});

it('takes out pictures, and shortens what is too long', () => {
  const picture = rowFrom(
    `## a\n${at('2026-12-30')}\nSee ![x](https://example.com/x.png) and ![y][z] here\n\n[z]: https://example.com/y`,
  );
  expect(kinds(picture)).toEqual(['pictures']);
  expect(picture.content).toMatchObject({ markdown: expect.stringMatching(/^See\s+and\s+here/) });
  for (const text of ['!![x](https://a.com/a)[y](https://a.com/b)', '![![x](https://a.com/a)][z']) {
    const { content } = rowFrom(`## a\n${at('2026-12-30')}\n${text}\n\n[z]: https://a.com/c`);
    expect(
      JSON.stringify(parseMarkdown(content.kind === 'own' ? content.markdown : '')),
    ).not.toMatch(/"image/);
  }
  const oneLine = rowFrom(`## a\n${at('2026-12-30')}\n${'x'.repeat(30_000)}`);
  expect(oneLine.content).toMatchObject({ markdown: 'x'.repeat(20_000) });
  const long = rowFrom(`## ${'t'.repeat(200)}\n${at('2026-12-30')}\n${'- step\n'.repeat(5000)}`);
  expect(kinds(long)).toEqual(['shortened']);
  expect(long.content.title).toHaveLength(81);
  expect(rowFrom(`## **\n${at('2026-12-30')}`).content.title).toBe('New activity');
});

it('gives described pictures a place, but never real ones or other photos', () => {
  const text = `## a\n${at('2026-12-30')}\n\n![a shake](picture)\n\nHi\n- [ ] ![oats](picture) 🥣 Oats\n- [ ] ![x](https://a.com/x) Milk\n- [ ] ![](photo:0123456789abcdef) Tea`;
  const row = rowFrom(text);
  const [cover, oats] = row.pictures.map(({ id }) => id);
  expect(row.pictures).toHaveLength(2);
  expect(kinds(row)).toEqual(['pictures']);
  const markdown = row.content.kind === 'own' ? row.content.markdown : '';
  expect(markdown).toContain(`![](photo:${cover})\n\n`);
  expect(markdown).toContain(`- [ ] ![](photo:${oats}) 🥣 Oats`);
  expect(markdown).not.toMatch(/https:|0123456789abcdef/);
  expect(previewOf(markdown)).toBe('Hi · 🥣 Oats · Milk · Tea');

  const without = rowFrom(text, { wantsPictures: false });
  expect(without.pictures).toEqual([]);
  expect(without.content).toMatchObject({ markdown: expect.not.stringContaining('![') });
});

it('shows the words of a text on one line', () => {
  expect(previewOf('### Before\n- [ ] **Warm** up\n- [x] Run\n\nSlowly')).toBe(
    'Before · Warm up · Run · Slowly',
  );
});

it('reads times in the zone of the answer', () => {
  const tokyo = { answerZone: 'Asia/Tokyo' };
  expect(rowFrom(`## a\n${at('2026-12-30')}`, tokyo).choice.plan).toEqual({
    start: '2026-12-30T04:30',
    end: '2026-12-30T05:15',
    timeZone,
  });
  const repeat = rowFrom(`## a\n${at('2026-12-30')}\nrepeat: daily`, tokyo);
  expect(repeat.choice.plan.timeZone).toBe('Asia/Tokyo');
});

const saved = (title: string, start: string, end: string) =>
  ({
    id: title,
    title,
    seriesId: null,
    status: 'planned',
    plannedStart: `2026-12-30T${start}`,
    plannedEnd: `2026-12-30T${end}`,
    plannedTimeZone: timeZone,
  }) as ActivitySummary;

it('does not choose what is already planned', () => {
  const rows = rowsFrom(`## Run\n${at('2026-12-30')}\n## Swim\n${at('2026-12-30')}`);
  const [run, swim] = markDuplicates(rows, [saved('run ', '06:30', '08:00')], now);
  expect(run).toMatchObject({ isChosen: false, notes: [{ kind: 'duplicate' }] });
  expect(swim).toMatchObject({ isChosen: true, notes: [] });
});

it('finds overlaps with the calendar and among chosen rows', () => {
  const rows = rowsFrom(
    `## Run\n${at('2026-12-30')}
## Call\n${at('2026-12-30', '07:00', '08:00')}
## Daily\n${at('2026-12-29', '07:10', '07:20')}\nrepeat: daily
## Later\n${at('2026-12-30', '20:00', '21:00')}
## Over\n${at('2026-12-28')}`,
  );
  const calendar = [saved('Work', '07:30', '12:00')];
  const overlaps = findRowOverlaps(rows, calendar, now);
  expect([...overlaps]).toEqual([
    ['0', ['Call', 'Daily']],
    ['1', ['Work', 'Run', 'Daily']],
    ['2', ['Run', 'Call']],
    ['3', []],
  ]);
  const without = rows.map((row) => (row.key === '1' ? { ...row, isChosen: false } : row));
  expect(findRowOverlaps(without, calendar, now).get('0')).toEqual(['Daily']);
  expect(rowsRange(rows, now)).toEqual(['2026-12-25T00:00', '2027-04-02T00:00']);
  expect(firstPlanOf(rows.slice(0, 4), now)?.start).toBe('2026-12-30T06:30');
});

describe('online parts', () => {
  const text = `## Trip\n${at('2026-12-30 Wed')}\nGo early.\n- **🌐 weather: Chiang Mai**\n🌐 map: Wat Phra Singh, Chiang Mai\nHave fun.`;
  const markdownOf = ({ content }: ScheduleRow) => (content.kind === 'own' ? content.markdown : '');

  it('puts each in a paragraph of its own', () => {
    const row = rowFrom(text);
    expect(markdownOf(row)).toBe(
      'Go early.\n\n🌐 weather: Chiang Mai\n\n🌐 map: Wat Phra Singh, Chiang Mai\n\nHave fun.',
    );
    expect(kinds(row)).toEqual([]);
  });

  it('leaves them out if they are off, or there are too many', () => {
    const off = rowFrom(text, { wantsOnline: false });
    expect(markdownOf(off)).not.toContain('🌐');
    expect(kinds(off)).toEqual(['onlineOff']);
    const many = rowFrom(`## Trip\n${at('2026-12-30 Wed')}\n${'🌐 map: Bangkok\n'.repeat(9)}`);
    expect(markdownOf(many).match(/🌐/g)).toHaveLength(6);
    expect(kinds(many)).toEqual(['onlineMany']);
  });
});

it('reads several categories, with the main one first', () => {
  const row = rowFrom(`## a\n${at('2026-12-30')}\ncategory: exercise, cooking`);
  expect(row.content).toMatchObject({ categoryId: 'exercise', moreCategories: 'cooking' });
});
