import { migrateDatabase } from '@/db/migrate';
import {
  createActivityRepository,
  type ActivityRepository,
  type ActivitySummary,
  type Plan,
} from '@/db/repositories/activity-repository';
import { occurrenceId, planOn, readOccurrenceId, type Repeat } from '@/db/repositories/occurrences';
import { createTestDatabase } from '@/test/test-database';

import {
  createRepeatReader,
  deleteScopes,
  editedFrom,
  findBegun,
  isMissed,
  repeatOf,
  type RepeatReader,
} from './repeats';

let repository: ActivityRepository;
let repeats: RepeatReader;

let checks: boolean[];

beforeEach(async () => {
  checks = [];
  const db = createTestDatabase();
  await migrateDatabase(db);
  let id = 0;
  repository = createActivityRepository(db, {
    createId: () => `id-${++id}`,
    readChecks: () => checks,
    now: () => new Date(0),
  });
  repeats = createRepeatReader(repository);
});

const daily: Repeat = { pattern: { unit: 'day', interval: 1 }, endDate: null };
const jan = (day: number) => `2027-01-${String(day).padStart(2, '0')}`;
const on = (day: number, start = '18:00', end = '19:00', timeZone = 'Asia/Bangkok'): Plan => ({
  start: `${jan(day)}T${start}`,
  end: `${jan(day)}T${end}`,
  timeZone,
});
const at = (day: number, time: string) => new Date(`${jan(day)}T${time}:00+07:00`);

/** A repeat from 1 January 2027 at 18:00. `id` gives the ID of a date in January. */
function add(repeat = daily, plan = on(1)) {
  const content = { title: 'Run', categoryId: 'exercise', markdown: '' };
  const first = repository.scheduleOwn(content, [], plan, 10, repeat);
  const seriesId = readOccurrenceId(first)?.seriesId ?? '';
  return { seriesId, id: (day: number) => occurrenceId(seriesId, jan(day)) };
}
/** The day in January of each, by its place in the repeat. */
const days = (activities: ActivitySummary[]) =>
  activities.map(({ occurrenceDate }) => Number(occurrenceDate?.slice(-2))).sort((a, b) => a - b);
const get = (id: string) => {
  const activity = repository.get(id);
  if (!activity) throw new Error(`Missing: ${id}`);
  return activity;
};

describe('between two times', () => {
  it('has every date once, also those with their own row', () => {
    const { id } = add();
    repository.startPlanned(id(3));
    repository.delete(id(4));
    const found = repeats.listPlannedBetween(`${jan(2)}T00:00`, `${jan(6)}T00:00`);
    expect(days(found)).toEqual([2, 3, 5]);
    expect(found.find((activity) => activity.id === id(3))?.status).toBe('in_progress');
  });

  it('has one that was moved at its new time only', () => {
    const { id } = add();
    repository.changePlan(id(2), on(9, '08:00', '09:00'), null);
    expect(days(repeats.listPlannedBetween(`${jan(1)}T00:00`, `${jan(4)}T00:00`))).toEqual([1, 3]);
    expect(days(repeats.listPlannedBetween(`${jan(9)}T00:00`, `${jan(10)}T00:00`))).toEqual([2, 9]);
  });

  it('leaves out the end, as for other activities', () => {
    add();
    expect(days(repeats.listPlannedBetween(`${jan(2)}T18:00`, `${jan(3)}T18:00`))).toEqual([2]);
  });

  it('follows a change from a date on', () => {
    const { seriesId } = add();
    repository.changeSeriesPlan(seriesId, jan(3), on(3, '07:00', '08:00'), 10, daily);
    const found = repeats.listPlannedBetween(`${jan(2)}T00:00`, `${jan(4)}T00:00`);
    expect(found.map(({ plannedStart }) => plannedStart)).toEqual([
      `${jan(2)}T18:00`,
      `${jan(3)}T07:00`,
    ]);
  });
});

describe('on Today', () => {
  const current = (now: Date) => days(repeats.listCurrent(now));

  it('has the latest date that was missed, and the next one', () => {
    add();
    expect(current(at(1, '08:00'))).toEqual([1]);
    expect(current(at(5, '17:59'))).toEqual([4, 5]);
    // The one before leaves when the next begins.
    expect(current(at(5, '18:00'))).toEqual([5, 6]);
    expect(current(at(5, '19:00'))).toEqual([5, 6]);
  });

  it('has nothing overdue after the latest date was done, skipped or deleted', () => {
    const { id } = add();
    repository.startPlanned(id(4));
    repository.skip(id(5));
    repository.delete(id(6));
    expect(current(at(4, '20:00'))).toEqual([7]);
    expect(current(at(5, '20:00'))).toEqual([7]);
    expect(current(at(6, '20:00'))).toEqual([7]);
  });

  it('keeps one that is under way when the next begins', () => {
    const long = { ...on(1, '18:00'), end: `${jan(2)}T18:00` };
    const { seriesId } = add(daily, long);
    // From the 3rd on, it begins at noon, while the one before goes on until 18:00.
    repository.changeSeriesPlan(seriesId, jan(3), on(3, '12:00', '13:00'), 10, daily);
    expect(current(at(3, '12:30'))).toEqual([2, 3, 4]);
    expect(current(at(3, '18:00'))).toEqual([3, 4]);
  });

  it('drops a changed date that was missed once a later one begins', () => {
    const { id } = add();
    repository.changePlan(id(2), on(2, '20:00', '21:00'), null);
    expect(current(at(3, '17:00'))).toEqual([2, 3]);
    expect(current(at(3, '18:00'))).toEqual([3, 4]);
    // One that was moved to a later day is still to come.
    repository.changePlan(id(2), on(9, '20:00', '21:00'), null);
    expect(current(at(3, '18:00'))).toEqual([2, 3, 4]);
  });

  it('shows the last date as overdue after the repeat has ended', () => {
    add({ ...daily, endDate: jan(3) });
    expect(current(at(20, '12:00'))).toEqual([3]);
  });

  it('leaves other activities alone', () => {
    add();
    const content = { title: 'Once', categoryId: 'work', markdown: '' };
    const id = repository.scheduleOwn(content, [], on(1, '08:00', '09:00'), null);
    expect(repeats.listCurrent(at(20, '12:00')).map((activity) => activity.id)).toContain(id);
  });
});

it('knows in Calendar which dates were missed', () => {
  add();
  const now = at(4, '20:00');
  const begun = findBegun(repository.listParts(), now);
  const missed = repeats
    .listPlannedBetween(`${jan(1)}T00:00`, `${jan(7)}T00:00`)
    .filter((activity) => isMissed(activity, begun, now));
  expect(days(missed)).toEqual([1, 2, 3]);
});

describe('for reminders', () => {
  it('has the dates of the coming days, and the first that is left out', () => {
    add();
    const { planned, later } = repeats.listForReminders(at(5, '12:00'), 3);
    expect(days(planned)).toEqual([4, 5, 6, 7]);
    expect(days(later)).toEqual([8]);
  });

  it('has the next date however far away it is', () => {
    const yearly: Repeat = {
      pattern: { unit: 'year', interval: 1, month: 1, day: 1 },
      endDate: '2028-12-31',
    };
    add(yearly);
    const { planned, later } = repeats.listForReminders(at(2, '12:00'), 60);
    expect(planned.map(({ occurrenceDate }) => occurrenceDate)).toEqual([jan(1), '2028-01-01']);
    expect(later).toEqual([]);
  });

  it('has none for dates that were started, skipped or deleted', () => {
    const { id } = add();
    repository.startPlanned(id(2));
    repository.skip(id(3));
    repository.delete(id(4));
    expect(days(repeats.listForReminders(at(1, '12:00'), 5).planned)).toEqual([1, 5]);
  });
});

it('keeps the clock time when the clocks change', () => {
  // 02:00 becomes 03:00 in New York on 14 March 2027.
  const start = {
    start: '2027-03-12T08:00',
    end: '2027-03-12T09:00',
    timeZone: 'America/New_York',
  };
  add(daily, start);
  const now = new Date('2027-03-13T12:59:59Z');
  const next = (moment: Date) => repeats.listCurrent(moment).at(-1)?.plannedStart;
  expect(next(now)).toBe('2027-03-13T08:00');
  expect(next(new Date('2027-03-14T11:59:59Z'))).toBe('2027-03-14T08:00');
  expect(next(new Date('2027-03-14T12:00:00Z'))).toBe('2027-03-15T08:00');
});

it('gives the end of the whole repeat after a part of it was changed', () => {
  const { seriesId, id } = add({ ...daily, endDate: jan(20) });
  const second: Repeat = { pattern: { unit: 'day', interval: 2 }, endDate: jan(20) };
  repository.changeSeriesPlan(seriesId, jan(5), on(5), 10, second);
  // Only the text is different from the 9th on.
  const own = { title: 'Walk', categoryId: 'exercise', markdown: '' };
  repository.changeOwnSeries(seriesId, jan(9), own);
  const ofDay = (day: number) => repeatOf(repository.listParts(), get(id(day)));
  expect(ofDay(2)).toMatchObject({ ...daily, endDate: jan(20), patternEnd: jan(4) });
  expect(ofDay(7)).toMatchObject({ ...second, patternEnd: jan(20) });
  expect(ofDay(9)).toMatchObject({ ...second, patternEnd: jan(20) });
  expect(repeatOf(repository.listParts(), { seriesId: null, occurrenceDate: null })).toBeNull();
});

describe('the dates that an edit changes', () => {
  const now = at(5, '12:00');
  const from = (id: string) => {
    const activity = get(id);
    const next = repeats.findNext(activity.seriesId ?? '', now);
    const date = editedFrom(activity, next, repository.listParts(), now);
    return date && Number(date.slice(-2));
  };

  it('are all to come, whichever of them was opened', () => {
    const { id } = add();
    expect([from(id(5)), from(id(8))]).toEqual([5, 5]);
  });

  it('are also the opened one if it was the latest to begin', () => {
    const { id } = add();
    expect(from(id(4))).toBe(4);
    repository.startPlanned(id(4));
    expect(from(id(4))).toBe(4);
  });

  it('leave out those that were missed', () => {
    const { id } = add();
    expect(from(id(2))).toBeUndefined();
    repository.startPlanned(id(2));
    expect(from(id(2))).toBe(5);
  });

  it('are only the opened one if it was changed separately', () => {
    const { id } = add();
    repository.changePlan(id(8), on(8, '20:00', '21:00'), null);
    expect(from(id(8))).toBeUndefined();
  });

  it('are only the opened one if nothing comes after it', () => {
    const { id } = add({ ...daily, endDate: jan(4) });
    expect(from(id(4))).toBeUndefined();
    const content = { title: 'Once', categoryId: 'work', markdown: '' };
    expect(from(repository.scheduleOwn(content, [], on(8), null))).toBeUndefined();
  });
});

describe('the choice of dates to delete', () => {
  const now = at(5, '12:00');
  const ask = (id: string) => {
    const activity = get(id);
    const next = repeats.findNext(activity.seriesId ?? '', now);
    const show = (choices: { scope: string; from: string }[]) =>
      choices.map(({ scope, from }) => `${scope} ${Number(from.slice(-2))}`);
    return show(deleteScopes(activity, next, repository.listParts(), now));
  };

  it('has all three for a later date', () => {
    const { id } = add();
    expect(ask(id(8))).toEqual(['one 8', 'later 8', 'all 5']);
  });

  it('has two for the next date, because they would be the same', () => {
    const { id } = add();
    expect(ask(id(5))).toEqual(['one 5', 'later 5']);
  });

  it('has two for one that has begun, because the later ones are all to come', () => {
    const { id } = add();
    expect(ask(id(4))).toEqual(['one 4', 'later 4']);
  });

  it('deletes only one if it is the last', () => {
    const { id } = add({ ...daily, endDate: jan(5) });
    expect(ask(id(5))).toEqual(['one 5']);
  });

  it('is not asked for other activities', () => {
    const content = { title: 'Once', categoryId: 'work', markdown: '' };
    const activity = get(repository.scheduleOwn(content, [], on(8), null));
    expect(deleteScopes(activity, undefined, [], now)).toEqual([]);
  });
});

describe('events', () => {
  const once = (title: string, plan: Plan, isEvent = true) =>
    repository.scheduleOwn(
      { title, categoryId: 'work', markdown: '' },
      [],
      plan,
      null,
      null,
      isEvent,
    );
  const titles = (now: Date) => repeats.listEvents(now).map(({ title }) => title);

  it('are listed in time order until they are over', () => {
    const { start, timeZone } = on(3, '08:00');
    once('trip', { start, end: `${jan(6)}T20:00`, timeZone });
    once('far', on(28));
    once('talk', on(4, '09:00', '10:00'));
    once('milk', on(4, '09:00', '10:00'), false);
    once('tokyo', on(4, '11:30', '12:30', 'Asia/Tokyo'));
    expect(titles(at(1, '12:00'))).toEqual(['trip', 'talk', 'tokyo', 'far']);
    // Half past twelve in Tokyo is half past ten in Bangkok.
    expect(titles(at(4, '10:00'))).toEqual(['trip', 'tokyo', 'far']);
    expect(titles(at(4, '10:30'))).toEqual(['trip', 'far']);
  });

  it('leave the list when they are finished', () => {
    const talk = once('talk', on(4));
    repository.startPlanned(talk);
    expect(titles(at(1, '12:00'))).toEqual(['talk']);
    repository.complete(talk);
    repository.skip(once('party', on(5)));
    expect(titles(at(1, '12:00'))).toEqual([]);
  });

  it('that repeat have the date under way and the next one', () => {
    const content = { title: 'Birthday', categoryId: 'personal', markdown: '' };
    add();
    repository.scheduleOwn(content, [], on(1), null, daily, true);
    expect(days(repeats.listEvents(at(3, '18:30')))).toEqual([3, 4]);
    expect(days(repeats.listEvents(at(3, '19:00')))).toEqual([4]);
  });
});

it('knows the usual time of a repeat when one date was moved', () => {
  const { id } = add();
  repository.changePlan(id(3), on(3, '07:00', '08:00'), 10);
  const moved = get(id(3));
  expect(moved.plannedStart).toBe(on(3, '07:00').start);
  const part = repeatOf(repository.listParts(), moved)?.part;
  expect(part && planOn(part, jan(3))).toEqual(on(3));
});

describe('completing one date', () => {
  /** Every way there is: the button on its page, sliding its row, and ticking the last step. */
  const ways: Record<string, (id: string) => void> = {
    'after it was started': (id) => {
      repository.startPlanned(id);
      repository.complete(id);
    },
    'without starting it': (id) => repository.completeNow(id),
    'after it was started, by sliding it': (id) => {
      repository.startPlanned(id);
      repository.completeNow(id);
    },
    'by its last step': (id) => {
      repository.startPlanned(id);
      repository.toggleItem(id, 0, { completeWhenAllChecked: true });
      repository.toggleItem(id, 1, { completeWhenAllChecked: true });
    },
  };

  it.each(Object.entries(ways))('%s leaves the other dates as they are', (_, complete) => {
    checks = [false, false];
    const { id } = add();
    complete(id(2));
    const states = repeats
      .listPlannedBetween(`${jan(1)}T00:00`, `${jan(5)}T00:00`)
      .map(({ occurrenceDate, status }) => `${occurrenceDate} ${status}`)
      .sort();
    expect(states).toEqual([
      `${jan(1)} planned`,
      `${jan(2)} completed`,
      `${jan(3)} planned`,
      `${jan(4)} planned`,
    ]);
    expect(repository.get(id(3))).toMatchObject({ startedAt: null, finishedAt: null });
  });
});

describe('undoing Start', () => {
  const start = (id: string) => {
    repository.startPlanned(id);
    repository.toggleItem(id, 0, { completeWhenAllChecked: false });
  };

  it('makes a date follow its repeat again, with its reminder', () => {
    checks = [false, true];
    const { id } = add();
    const reminded = () => days(repeats.listForReminders(at(1, '12:00'), 5).planned);
    const before = reminded();
    start(id(2));
    expect(reminded()).not.toContain(2);
    repository.undoStart(id(2));
    expect(reminded()).toEqual(before);
    expect(get(id(2))).toMatchObject({ status: 'planned', startedAt: null, hasRow: false });
    expect(repository.listItems(id(2)).map((item) => item.checkedAt !== null)).toEqual(checks);
  });

  it('keeps the time of a date that was moved, and clears the ticks', () => {
    checks = [false, true];
    const { id } = add();
    repository.changePlan(id(2), on(9, '08:00', '09:00'), null);
    start(id(2));
    repository.undoStart(id(2));
    expect(get(id(2))).toMatchObject({ status: 'planned', plannedStart: `${jan(9)}T08:00` });
    expect(repository.listItems(id(2)).map((item) => item.checkedAt !== null)).toEqual(checks);
  });

  it('does nothing for one that is finished', () => {
    const { id } = add();
    start(id(2));
    repository.complete(id(2));
    repository.undoStart(id(2));
    expect(get(id(2)).status).toBe('completed');
  });
});
