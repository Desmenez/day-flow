import { sql } from 'drizzle-orm';

import { createTestDatabase } from '@/test/test-database';
import { datesBetween, type Pattern } from '@/utils/recurrence';

import { migrateDatabase } from '../migrate';
import type { Database } from '../types';
import { createActivityRepository, type ActivityRepository } from './activity-repository';
import { occurrenceId, readOccurrenceId, ruleOf, type Repeat } from './occurrences';
import {
  createTemplateRepository,
  type Template,
  type TemplateRepository,
} from './template-repository';

let db: Database;
let templates: TemplateRepository;
let repository: ActivityRepository;

beforeEach(async () => {
  db = createTestDatabase();
  await migrateDatabase(db);
  let id = 0;
  let time = 0;
  const dependencies = {
    createId: () => `id-${++id}`,
    readChecks: (markdown: string) =>
      [...markdown.matchAll(/- \[(.)\]/g)].map((match) => match[1] === 'x'),
    now: () => new Date(++time),
  };
  templates = createTemplateRepository(db, dependencies);
  repository = createActivityRepository(db, dependencies);
});

const input = {
  title: 'Curry',
  description: 'Spicy',
  categoryId: 'cooking',
  durationMinutes: 30,
  tags: [],
  markdown: '- [ ] a\n- [x] b\n',
};
const own = { title: 'วิ่ง', categoryId: 'exercise', markdown: '- [ ] ยืดเส้น' };
const daily: Repeat = { pattern: { unit: 'day', interval: 1 }, endDate: null };
const on = (date: string, start = '18:00', end = '19:00') => ({
  start: `${date}T${start}`,
  end: `${date}T${end}`,
  timeZone: 'Asia/Bangkok',
});

function addTemplate(): Template {
  const template = templates.get(templates.create([input])[0] ?? '');
  if (!template) throw new Error('Nothing was created');
  return template;
}

/** A repeat from 1 January 2027. `at` gives the ID of a date in January. */
function addRepeat(repeat = daily, template = addTemplate()) {
  const first = repository.schedule(template, [], on('2027-01-01'), 10, repeat);
  const seriesId = readOccurrenceId(first)?.seriesId ?? '';
  return { first, seriesId, template, at: (day: number) => occurrenceId(seriesId, jan(day)) };
}

const jan = (day: number) => `2027-01-${String(day).padStart(2, '0')}`;
const get = (id: string) => {
  const activity = repository.get(id);
  if (!activity) throw new Error(`Missing: ${id}`);
  return activity;
};
it('remembers whether a repeat is an event, on every date and when it changes', () => {
  const first = repository.scheduleOwn(own, [], on('2027-01-01'), null, daily, true);
  const seriesId = readOccurrenceId(first)?.seriesId ?? '';
  const at = (day: number) => occurrenceId(seriesId, jan(day));
  const isEvent = (day: number) => get(at(day)).isEvent;
  repository.startPlanned(at(2));
  expect([isEvent(1), isEvent(2)]).toEqual([true, true]);

  repository.changeSeriesPlan(seriesId, jan(5), on('2027-01-05', '20:00', '21:00'), null, daily);
  expect(isEvent(6)).toBe(true);
  repository.changeSeriesPlan(seriesId, jan(8), on('2027-01-08'), null, daily, false);
  expect([isEvent(7), isEvent(9)]).toEqual([true, false]);

  repository.changePlan(at(9), on('2027-01-09'), null, true);
  expect([isEvent(9), isEvent(10)]).toEqual([true, false]);
  repository.changePlan(at(9), on('2027-01-09', '08:00', '09:00'), null);
  expect(isEvent(9)).toBe(true);
});

it('remembers whether its reminder is an alarm, on every date and when it changes', () => {
  const first = repository.scheduleOwn(own, [], on('2027-01-01'), 0, daily, false, true);
  const seriesId = readOccurrenceId(first)?.seriesId ?? '';
  const at = (day: number) => occurrenceId(seriesId, jan(day));
  const isAlarm = (day: number) => get(at(day)).isAlarm;
  repository.startPlanned(at(2));
  expect([isAlarm(1), isAlarm(2)]).toEqual([true, true]);

  // Without saying it, it stays as it is.
  repository.changeSeriesPlan(seriesId, jan(5), on('2027-01-05', '20:00', '21:00'), 0, daily);
  expect(isAlarm(6)).toBe(true);
  repository.changePlan(at(7), on('2027-01-07'), 0, undefined, false);
  expect([isAlarm(6), isAlarm(7), isAlarm(8)]).toEqual([true, false, true]);
  repository.stopRepeating(at(8), on('2027-01-08'), 0, undefined, false);
  expect(isAlarm(8)).toBe(false);
});

const ticks = (id: string) => repository.listItems(id).map((item) => item.checkedAt !== null);
const rows = () => db.all<{ id: string }>(sql`SELECT id FROM activities ORDER BY id`);
/** The dates without their own row, as each part gives them, in the first days of January. */
const parts = (to = jan(10)) =>
  repository.listParts().map((part) => datesBetween(ruleOf(part), part.startDate, to));

describe('a new repeat', () => {
  it('has every date without saving any activity', () => {
    const { first, at, template } = addRepeat();
    expect(first).toBe(at(1));
    expect(rows()).toEqual([]);
    expect(get(at(20))).toMatchObject({
      id: at(20),
      title: 'Curry',
      markdown: input.markdown,
      templateId: template.id,
      latestRevision: 1,
      status: 'planned',
      plannedStart: '2027-01-20T18:00',
      plannedEnd: '2027-01-20T19:00',
      reminderMinutes: 10,
      occurrenceDate: jan(20),
    });
    expect(ticks(at(20))).toEqual([false, true]);
    expect(
      repository.get(occurrenceId(readOccurrenceId(first)?.seriesId ?? '', '2026-12-31')),
    ).toBe(undefined);
  });

  it('starts on the first date that fits its pattern', () => {
    const tuesdays: Repeat = {
      pattern: { unit: 'week', interval: 2, weekdays: [2] },
      endDate: jan(20),
    };
    const id = repository.scheduleOwn(own, [], on('2027-01-01'), null, tuesdays);
    expect(readOccurrenceId(id)?.date).toBe(jan(5));
    expect(parts('2027-02-28')).toEqual([[jan(5), jan(19)]]);
  });

  it('can pass midnight', () => {
    const night = { ...on('2027-01-01', '23:00'), end: '2027-01-02T01:00' };
    const id = repository.scheduleOwn(own, [], night, null, daily);
    const other = id.replace(jan(1), jan(31));
    expect(get(other)).toMatchObject({
      plannedStart: '2027-01-31T23:00',
      plannedEnd: '2027-02-01T01:00',
    });
  });

  it('is refused without any dates', () => {
    const ended = { ...daily, endDate: '2026-12-31' };
    expect(() => repository.scheduleOwn(own, [], on('2027-01-01'), null, ended)).toThrow(
      'no dates',
    );
    expect(repository.listParts()).toEqual([]);
  });

  it('keeps its copy when the template is edited or deleted', () => {
    const { template, at } = addRepeat();
    templates.update(template.id, { ...input, title: 'New' });
    expect(get(at(2))).toMatchObject({ title: 'Curry', templateRevision: 1, latestRevision: 2 });
    templates.delete(template.id);
    expect(get(at(2))).toMatchObject({ title: 'Curry', templateId: null, latestRevision: null });
  });
});

describe('one date', () => {
  it('can be started, ticked and finished apart from the others', () => {
    const { at } = addRepeat();
    repository.startPlanned(at(2));
    repository.toggleItem(at(2), 0, { completeWhenAllChecked: true });
    expect(get(at(2))).toMatchObject({ id: at(2), status: 'completed', occurrenceDate: jan(2) });
    expect(ticks(at(2))).toEqual([true, true]);
    expect(get(at(3)).status).toBe('planned');
    expect(ticks(at(3))).toEqual([false, true]);
    expect(rows()).toHaveLength(1);
  });

  it('is started only once', () => {
    const { at } = addRepeat();
    repository.startPlanned(at(2));
    const { startedAt } = get(at(2));
    repository.startPlanned(at(2));
    expect(get(at(2)).startedAt).toEqual(startedAt);
    expect(rows()).toHaveLength(1);
  });

  it('can be moved to another date and keeps its place in the repeat', () => {
    const { at, seriesId } = addRepeat();
    repository.changePlan(at(2), on(jan(5), '08:00', '09:00'), null);
    expect(get(at(2))).toMatchObject({
      plannedStart: '2027-01-05T08:00',
      reminderMinutes: null,
      occurrenceDate: jan(2),
    });
    expect(get(at(5)).plannedStart).toBe('2027-01-05T18:00');
    expect([...repository.listTakenDates(seriesId, jan(1), jan(9))]).toEqual([jan(2)]);
    expect(repository.countChanged(seriesId, jan(2))).toBe(1);
    expect(repository.countChanged(seriesId, jan(3))).toBe(0);
  });

  it('can have its own text', () => {
    const id = repository.scheduleOwn(own, [], on('2027-01-01'), null, daily);
    repository.changeOwn(id, { ...own, title: 'เดิน' }, []);
    expect(get(id)).toMatchObject({ title: 'เดิน', status: 'planned' });
    expect(get(id.replace(jan(1), jan(2))).title).toBe('วิ่ง');
  });

  it('is gone after deleting it, with or without its own row', () => {
    const { at, seriesId } = addRepeat();
    repository.delete(at(2));
    repository.startPlanned(at(3));
    repository.delete(at(3));
    repository.delete(at(3));
    expect([2, 3].map((day) => repository.get(at(day)))).toEqual([undefined, undefined]);
    expect(get(at(4)).status).toBe('planned');
    expect([...repository.listTakenDates(seriesId, jan(1), jan(9))]).toEqual([jan(2), jan(3)]);
    // A tap that arrives late must not bring it back.
    repository.startPlanned(at(2));
    expect(() => repository.changePlan(at(2), on(jan(2)), null)).toThrow('deleted');
    expect(rows()).toEqual([]);
  });

  it('follows the repeat again when skipping is undone', () => {
    const { at } = addRepeat();
    repository.skip(at(2));
    expect(get(at(2)).status).toBe('skipped');
    repository.reopen(at(2));
    expect(get(at(2)).status).toBe('planned');
    expect(rows()).toEqual([]);
  });

  it('completes one date without Start, and follows the repeat again when that is undone', () => {
    const { at } = addRepeat();
    repository.completeNow(at(2));
    expect([2, 3].map((day) => get(at(day)).status)).toEqual(['completed', 'planned']);
    repository.reopen(at(2));
    expect(get(at(2)).status).toBe('planned');
    expect(rows()).toEqual([]);
  });

  it('skips several dates at once', () => {
    const { at } = addRepeat();
    repository.skipAll([at(2), at(3)]);
    expect([2, 3, 4].map((day) => get(at(day)).status)).toEqual(['skipped', 'skipped', 'planned']);
  });

  it('keeps its own time when skipping is undone after it was moved', () => {
    const { at } = addRepeat();
    repository.changePlan(at(2), on(jan(2), '20:00', '21:00'), 10);
    repository.skip(at(2));
    repository.reopen(at(2));
    expect(get(at(2))).toMatchObject({ status: 'planned', plannedStart: '2027-01-02T20:00' });
  });
});

describe('changing the time or pattern', () => {
  const change = (seriesId: string, day: number, repeat = daily, start = '07:00', end = '07:30') =>
    repository.changeSeriesPlan(seriesId, jan(day), on(jan(day), start, end), 0, repeat);

  it('leaves earlier dates as they were', () => {
    const { at, seriesId } = addRepeat();
    change(seriesId, 4);
    expect(get(at(3))).toMatchObject({ plannedStart: '2027-01-03T18:00', reminderMinutes: 10 });
    expect(get(at(4))).toMatchObject({
      plannedStart: '2027-01-04T07:00',
      plannedEnd: '2027-01-04T07:30',
      reminderMinutes: 0,
      title: 'Curry',
    });
    expect(parts(jan(5))).toEqual([
      [jan(1), jan(2), jan(3)],
      [jan(4), jan(5)],
    ]);
  });

  it('from the first date changes the whole repeat in place', () => {
    const { at, seriesId } = addRepeat();
    change(seriesId, 1);
    expect(parts()).toHaveLength(1);
    expect(get(at(1)).plannedStart).toBe('2027-01-01T07:00');
  });

  it('leaves dates that were started, finished, skipped, deleted or changed separately', () => {
    const { at, seriesId } = addRepeat();
    repository.startPlanned(at(5));
    repository.startPlanned(at(6));
    repository.toggleItem(at(6), 0, { completeWhenAllChecked: false });
    repository.complete(at(6));
    repository.skip(at(7));
    repository.delete(at(8));
    repository.changePlan(at(9), on(jan(9), '20:00', '21:00'), 30);
    const before = [5, 6, 7, 9].map((day) => [get(at(day)), ticks(at(day))]);

    change(seriesId, 4);

    expect([5, 6, 7, 9].map((day) => [get(at(day)), ticks(at(day))])).toEqual(before);
    expect(repository.get(at(8))).toBeUndefined();
    expect(get(at(10)).plannedStart).toBe('2027-01-10T07:00');
  });

  it('can change the pattern and the end', () => {
    const { seriesId } = addRepeat();
    const pattern: Pattern = { unit: 'week', interval: 1, weekdays: [1, 5] };
    change(seriesId, 3, { pattern, endDate: jan(11) });
    expect(parts(jan(31))).toEqual([
      [jan(1), jan(2)],
      [jan(4), jan(8), jan(11)],
    ]);
    change(seriesId, 8, { pattern, endDate: null });
    expect(parts(jan(19))).toEqual([
      [jan(1), jan(2)],
      [jan(4)],
      [jan(8), jan(11), jan(15), jan(18)],
    ]);
  });

  it('keeps an interval in step', () => {
    const everyThird: Repeat = { pattern: { unit: 'day', interval: 3 }, endDate: null };
    const { seriesId } = addRepeat(everyThird);
    change(seriesId, 7, everyThird);
    expect(parts(jan(14))).toEqual([
      [jan(1), jan(4)],
      [jan(7), jan(10), jan(13)],
    ]);
  });

  it('reaches later parts and keeps their text', () => {
    const first = repository.scheduleOwn(own, [], on('2027-01-01'), null, daily);
    const { seriesId = '' } = readOccurrenceId(first) ?? {};
    repository.changeOwnSeries(seriesId, jan(6), { ...own, title: 'เดิน' });
    const pattern: Pattern = { unit: 'day', interval: 2 };
    change(seriesId, 3, { pattern, endDate: jan(9) });
    expect(parts()).toEqual([
      [jan(1), jan(2)],
      [jan(3), jan(5)],
      [jan(7), jan(9)],
    ]);
    const titles = [2, 5, 7].map((day) => get(occurrenceId(seriesId, jan(day))).title);
    expect(titles).toEqual(['วิ่ง', 'วิ่ง', 'เดิน']);
    expect(get(occurrenceId(seriesId, jan(7))).plannedStart).toBe('2027-01-07T07:00');
  });

  it('drops later parts that are after the new end', () => {
    const first = repository.scheduleOwn(own, [], on('2027-01-01'), null, daily);
    const { seriesId = '' } = readOccurrenceId(first) ?? {};
    repository.changeOwnSeries(seriesId, jan(6), { ...own, title: 'เดิน' });
    change(seriesId, 2, { ...daily, endDate: jan(4) });
    expect(parts()).toEqual([[jan(1)], [jan(2), jan(3), jan(4)]]);
  });

  it('can begin later than the date it was changed from', () => {
    const { seriesId } = addRepeat();
    repository.changeSeriesPlan(seriesId, jan(3), on(jan(5), '07:00', '07:30'), 0, daily);
    expect(parts(jan(6))).toEqual([
      [jan(1), jan(2)],
      [jan(5), jan(6)],
    ]);
  });

  it('changes nothing if no date would be left', () => {
    const { seriesId } = addRepeat();
    expect(() => change(seriesId, 5, { ...daily, endDate: jan(4) })).toThrow('no dates');
    expect(parts(jan(6))).toEqual([[1, 2, 3, 4, 5, 6].map(jan)]);
  });
});

describe('changing the text', () => {
  it('from a date on leaves earlier and separately changed dates', () => {
    const first = repository.scheduleOwn(own, [], on('2027-01-01'), 10, daily);
    const { seriesId = '' } = readOccurrenceId(first) ?? {};
    const at = (day: number) => occurrenceId(seriesId, jan(day));
    repository.changePlan(at(5), on(jan(5), '20:00', '21:00'), null);
    repository.changeOwnSeries(seriesId, jan(3), { ...own, markdown: '- [ ] a\n- [ ] b' });
    expect([2, 3, 4, 5].map((day) => ticks(at(day)).length)).toEqual([1, 2, 2, 1]);
    expect(get(at(4))).toMatchObject({ plannedStart: '2027-01-04T18:00', reminderMinutes: 10 });
  });

  it('updates later dates from the template', () => {
    const { template, seriesId, at } = addRepeat();
    repository.startPlanned(at(4));
    templates.update(template.id, { ...input, title: 'New' });
    const latest = templates.get(template.id);
    if (!latest) throw new Error('Missing test data');
    repository.updateSeriesFromTemplate(seriesId, jan(3), latest);
    expect([2, 3, 4, 5].map((day) => get(at(day)).title)).toEqual(['Curry', 'New', 'Curry', 'New']);
    expect(get(at(5))).toMatchObject({ templateRevision: 2, plannedStart: '2027-01-05T18:00' });
  });

  it('takes no text of another template', () => {
    const { seriesId } = addRepeat();
    expect(() => repository.updateSeriesFromTemplate(seriesId, jan(3), addTemplate())).toThrow();
    expect(parts(jan(3))).toHaveLength(1);
  });

  it('can get own text in the place of its template, from a date on', () => {
    const { template, seriesId, at } = addRepeat();
    repository.changeOwnSeries(seriesId, jan(3), own);
    expect(get(at(2))).toMatchObject({ title: 'Curry', templateId: template.id });
    expect(get(at(3))).toMatchObject({ title: own.title, templateId: null, templateRevision: 0 });
    expect(() => repository.updateSeriesFromTemplate(seriesId, jan(3), template)).toThrow();
  });
});

describe('ending', () => {
  it('deletes this and later dates, and keeps what was started or finished', () => {
    const { at, seriesId } = addRepeat();
    repository.startPlanned(at(5));
    repository.skip(at(6));
    repository.changePlan(at(7), on(jan(7), '20:00', '21:00'), null);
    repository.deleteSeriesFrom(seriesId, jan(4), at(4));
    expect(parts()).toEqual([[jan(1), jan(2), jan(3)]]);
    expect([4, 7, 8].map((day) => repository.get(at(day)))).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect([5, 6].map((day) => get(at(day)).status)).toEqual(['in_progress', 'skipped']);
  });

  it('also deletes the opened activity if it was started', () => {
    const { at, seriesId } = addRepeat();
    repository.startPlanned(at(4));
    repository.startPlanned(at(5));
    repository.deleteSeriesFrom(seriesId, jan(4), at(4));
    expect(repository.get(at(4))).toBeUndefined();
    expect(get(at(5)).status).toBe('in_progress');
  });

  it('removes a repeat without dates, and what was done becomes an ordinary activity', () => {
    const { at, seriesId } = addRepeat();
    repository.startPlanned(at(1));
    repository.complete(at(1));
    repository.delete(at(2));
    repository.deleteSeriesFrom(seriesId, jan(1), at(3));
    for (const table of ['recurrence_series', 'recurrence_parts', 'recurrence_removed_dates']) {
      expect(db.all(sql.raw(`SELECT * FROM ${table}`))).toEqual([]);
    }
    expect(get(at(1))).toMatchObject({ status: 'completed', seriesId: null });
    repository.delete(at(1));
    expect(repository.get(at(1))).toBeUndefined();
  });

  it('can keep one date and stop repeating', () => {
    const { at, seriesId } = addRepeat();
    repository.changePlan(at(6), on(jan(6), '20:00', '21:00'), null);
    repository.stopRepeating(at(4), on(jan(4), '08:00', '09:00'), 30);
    expect(parts()).toEqual([[jan(1), jan(2), jan(3)]]);
    expect(get(at(4))).toMatchObject({ plannedStart: '2027-01-04T08:00', reminderMinutes: 30 });
    expect(rows()).toHaveLength(1);
    expect(repository.listTakenDates(seriesId, jan(1), jan(9)).size).toBe(1);
  });
});

describe('making a planned activity repeat', () => {
  it('moves its content into the repeat', () => {
    const template = addTemplate();
    const id = repository.schedule(template, [false, true], on('2027-01-01'), 10);
    const first = repository.startRepeating(id, on('2027-01-02'), 30, daily);
    expect(repository.get(id)).toBeUndefined();
    expect(rows()).toEqual([]);
    expect(get(first)).toMatchObject({
      title: 'Curry',
      templateId: template.id,
      templateRevision: 1,
      plannedStart: '2027-01-02T18:00',
      reminderMinutes: 30,
    });
  });

  it('changes nothing if it was started, or if the repeat has no dates', () => {
    const id = repository.scheduleOwn(own, [], on('2027-01-01'), 10);
    const ended = { ...daily, endDate: '2026-12-31' };
    expect(() => repository.startRepeating(id, on('2027-01-01'), 10, ended)).toThrow('no dates');
    expect(get(id).status).toBe('planned');
    repository.startPlanned(id);
    expect(() => repository.startRepeating(id, on('2027-01-01'), 10, daily)).toThrow('started');
    expect(get(id).status).toBe('in_progress');
    expect(repository.listParts()).toEqual([]);
  });
});

describe('scheduleAll', () => {
  const run = { own, when: on('2026-12-30'), reminderMinutes: 10, repeat: null };

  it('saves activities, repeats and copies of templates together', () => {
    const template = templates.get(templates.create([input])[0] ?? '') as Template;
    const [first = '', second = '', third = ''] = repository.scheduleAll([
      run,
      { ...run, repeat: daily, reminderMinutes: null },
      { template, when: on('2026-12-31'), reminderMinutes: 0, repeat: null },
    ]);
    expect(repository.get(first)).toMatchObject({
      title: 'วิ่ง',
      status: 'planned',
      templateId: null,
      plannedStart: '2026-12-30T18:00',
      reminderMinutes: 10,
    });
    expect(readOccurrenceId(second)?.date).toBe('2026-12-30');
    expect(repository.listParts()).toHaveLength(1);
    expect(repository.get(third)).toMatchObject({ templateId: template.id, title: 'Curry' });
    expect(repository.listItems(third).map(({ checkedAt }) => checkedAt !== null)).toEqual([
      false,
      true,
    ]);
  });

  it('saves nothing if one of them fails', () => {
    const existing = repository.scheduleOwn(own, [false], on('2026-12-29'), null);
    const before = repository.get(existing);
    const ended: Repeat = { ...daily, endDate: '2026-12-01' };
    expect(() =>
      repository.scheduleAll([run, { ...run, repeat: daily }, { ...run, repeat: ended }]),
    ).toThrow();
    expect(repository.listPlanned().map(({ id }) => id)).toEqual([existing]);
    expect(repository.listParts()).toEqual([]);
    expect(repository.get(existing)).toEqual(before);
  });
});
