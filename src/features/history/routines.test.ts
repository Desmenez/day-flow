import { migrateDatabase } from '@/db/migrate';
import {
  createActivityRepository,
  type ActivityRepository,
  type Plan,
} from '@/db/repositories/activity-repository';
import { occurrenceId, readOccurrenceId, type Repeat } from '@/db/repositories/occurrences';
import { createRepeatReader } from '@/features/activities/repeats';
import { createTestDatabase } from '@/test/test-database';
import { shiftDate } from '@/utils/wall-time';

import { countDone, createRoutineReader, type Routine } from './routines';

let repository: ActivityRepository;
let routines: ReturnType<typeof createRoutineReader>;

beforeEach(async () => {
  const db = createTestDatabase();
  await migrateDatabase(db);
  let id = 0;
  repository = createActivityRepository(db, {
    createId: () => `id-${++id}`,
    readChecks: () => [],
    now: () => new Date(0),
  });
  routines = createRoutineReader(repository, createRepeatReader(repository));
});

const daily: Repeat = { pattern: { unit: 'day', interval: 1 }, endDate: null };
const jan = (day: number) => `2027-01-${String(day).padStart(2, '0')}`;
const on = (day: number, start = '18:00', end = '19:00'): Plan => ({
  start: `${jan(day)}T${start}`,
  end: `${jan(day)}T${end}`,
  timeZone: 'Asia/Bangkok',
});
const at = (day: number, time: string) => new Date(`${jan(day)}T${time}:00+07:00`);

function add(repeat = daily, plan = on(1), title = 'Run') {
  const content = { title, categoryId: 'exercise', markdown: '' };
  const first = repository.scheduleOwn(content, [], plan, 10, repeat);
  const seriesId = readOccurrenceId(first)?.seriesId ?? '';
  return { seriesId, id: (day: number) => occurrenceId(seriesId, jan(day)) };
}
function complete(id: string) {
  repository.startPlanned(id);
  repository.complete(id);
}
/** For example "5 missed". */
const past = (routine: Routine | undefined) =>
  routine?.past.map(
    ({ activity, result }) => `${Number(activity.occurrenceDate?.slice(-2))} ${result}`,
  );
const comingDays = (routine: Routine | undefined) =>
  routine?.coming.map(({ occurrenceDate }) => Number(occurrenceDate?.slice(-2)));

describe('past dates', () => {
  it('are done, skipped or missed, with the latest first', () => {
    const { seriesId, id } = add();
    complete(id(1));
    repository.skip(id(2));
    complete(id(4));
    const routine = routines.get(seriesId, at(5, '18:30'), 12);
    expect(past(routine)).toEqual(['4 done', '3 missed', '2 skipped', '1 done']);
    expect(countDone(routine?.past ?? [])).toBe(2);
  });

  it('leave out one that is only overdue, and one in progress', () => {
    const { seriesId, id } = add();
    repository.startPlanned(id(2));
    expect(past(routines.get(seriesId, at(3, '20:00'), 12))).toEqual(['1 missed']);
  });

  it('leave out deleted dates', () => {
    const { seriesId, id } = add();
    complete(id(2));
    repository.delete(id(2));
    repository.delete(id(3));
    expect(past(routines.get(seriesId, at(5, '12:00'), 12))).toEqual(['1 missed']);
  });

  it('have one that was moved and then missed', () => {
    const { seriesId, id } = add();
    repository.changePlan(id(2), on(2, '20:00', '21:00'), null);
    expect(past(routines.get(seriesId, at(4, '12:00'), 12))).toEqual(['2 missed', '1 missed']);
  });

  it('have one that was done before its time', () => {
    const { seriesId, id } = add();
    complete(id(9));
    expect(past(routines.get(seriesId, at(2, '12:00'), 12))).toEqual(['9 done']);
  });

  it('are counted again after Reopen', () => {
    const { seriesId, id } = add();
    repository.skip(id(1));
    repository.reopen(id(1));
    expect(past(routines.get(seriesId, at(3, '12:00'), 12))).toEqual(['1 missed']);
  });

  it('stay when the repeat gets another pattern and time', () => {
    const { seriesId, id } = add();
    complete(id(1));
    repository.changeSeriesPlan(seriesId, jan(3), on(3, '07:00', '08:00'), 10, {
      pattern: { unit: 'day', interval: 2 },
      endDate: null,
    });
    const routine = routines.get(seriesId, at(7, '07:30'), 12);
    expect(past(routine)).toEqual(['5 missed', '3 missed', '2 missed', '1 done']);
    expect(routine?.repeat.pattern).toEqual({ unit: 'day', interval: 2 });
  });

  it('are cut at the limit, whatever happened to them', () => {
    const { seriesId, id } = add();
    [1, 2, 5, 6].forEach((day) => complete(id(day)));
    const now = at(8, '12:00');
    expect(past(routines.get(seriesId, now, 3))).toEqual(['6 done', '5 done', '4 missed']);
    expect(past(routines.get(seriesId, now, 2))).toEqual(['6 done', '5 done']);
    expect(past(routines.get(seriesId, now, 12))).toHaveLength(6);
  });

  it('are found behind many dates that were deleted', () => {
    const { seriesId } = add();
    for (let day = 1; day <= 120; day += 1) {
      repository.delete(occurrenceId(seriesId, shiftDate(jan(1), day)));
    }
    const now = new Date(`${shiftDate(jan(1), 122)}T12:00:00+07:00`);
    expect(past(routines.get(seriesId, now, 12))).toEqual(['1 missed']);
  });
});

describe('the list', () => {
  it('is in order of the next date, with ended ones last', () => {
    add(daily, on(1, '18:00', '19:00'), 'Evening');
    add(daily, on(1, '06:00', '07:00'), 'Morning');
    add({ ...daily, endDate: jan(1) }, on(1), 'Once');
    add({ ...daily, endDate: jan(2) }, on(1), 'Twice');
    const list = routines.list(at(4, '05:00'));
    expect(list.map(({ part, isEnded }) => [part.title, isEnded])).toEqual([
      ['Morning', false],
      ['Evening', false],
      ['Twice', true],
      ['Once', true],
    ]);
  });

  it('has nothing for activities that do not repeat', () => {
    repository.scheduleOwn({ title: 'a', categoryId: 'work', markdown: '' }, [], on(1), null);
    expect(routines.list(at(1, '08:00'))).toEqual([]);
  });
});

describe('what comes next', () => {
  it('is the one under way, then the next', () => {
    const { seriesId } = add();
    expect(comingDays(routines.get(seriesId, at(2, '18:30'), 12))).toEqual([2, 3]);
  });

  it('includes a date that was changed separately', () => {
    const { seriesId, id } = add();
    repository.changePlan(id(3), on(3, '20:00', '21:00'), null);
    expect(comingDays(routines.get(seriesId, at(2, '20:00'), 12))).toEqual([3, 4]);
  });

  it('follows a change of the text, but not of a single date', () => {
    const { seriesId, id } = add();
    repository.changeOwn(id(3), { title: 'Only one', categoryId: 'work', markdown: '' }, []);
    repository.changeOwnSeries(seriesId, jan(5), {
      title: 'Swim',
      categoryId: 'exercise',
      markdown: '',
    });
    expect(routines.get(seriesId, at(2, '20:00'), 12)?.part.title).toBe('Run');
    expect(routines.get(seriesId, at(4, '20:00'), 12)?.part.title).toBe('Swim');
  });
});

describe('a repeat that ended', () => {
  it('keeps its past after the upcoming dates are deleted', () => {
    const { seriesId, id } = add();
    complete(id(1));
    repository.deleteSeriesFrom(seriesId, jan(4), id(4));
    const routine = routines.get(seriesId, at(6, '12:00'), 12);
    expect(routine).toMatchObject({ isEnded: true, coming: [] });
    expect(past(routine)).toEqual(['2 missed', '1 done']);
  });

  it("hasn't ended while its last date is in progress", () => {
    const { seriesId, id } = add({ ...daily, endDate: jan(2) });
    repository.startPlanned(id(2));
    expect(routines.get(seriesId, at(2, '20:00'), 12)?.isEnded).toBe(false);
    repository.complete(id(2));
    expect(routines.get(seriesId, at(2, '20:00'), 12)?.isEnded).toBe(true);
  });

  it('is gone if nothing had begun', () => {
    const { seriesId, id } = add();
    repository.deleteSeriesFrom(seriesId, jan(1), id(1));
    expect(routines.get(seriesId, at(1, '08:00'), 12)).toBeUndefined();
  });
});
