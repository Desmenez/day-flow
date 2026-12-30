import type { Plan } from '@/db/repositories/activity-repository';
import type { Repeat } from '@/db/repositories/occurrences';
import type { Pattern } from '@/utils/recurrence';

import {
  findPlanError,
  firstPlan,
  isForLater,
  isEventChoice,
  isLong,
  movePlanTo,
  planMoments,
  planOf,
  planState,
  savedEventChoice,
  setDate,
  setEndDate,
  setEndTime,
  setStartTime,
  shareOf,
  suggestPlan,
} from './plan';

const timeZone = 'Asia/Bangkok';
const plan = (start: string, end: string, zone = timeZone): Plan => ({
  start,
  end,
  timeZone: zone,
});
const evening = plan('2026-12-29T18:00', '2026-12-29T19:00');

describe('whether a plan is an event', () => {
  const daily: Repeat = { pattern: { unit: 'day', interval: 1 }, endDate: null };
  const trip = plan('2026-12-29T08:00', '2027-01-02T20:00');

  it.each([
    ['one written by hand', { plan: evening, repeat: null, eventByDefault: true }, true],
    ['one from a template or an AI', { plan: evening, repeat: null }, false],
    ['a trip', { plan: trip, repeat: null }, true],
    ['a repeat', { plan: evening, repeat: daily, eventByDefault: true }, false],
    ['a birthday the user turned on', { plan: evening, repeat: daily, isEvent: true }, true],
    ['a trip the user turned off', { plan: trip, repeat: null, isEvent: false }, false],
  ])('%s', (_name, choice, expected) => {
    expect(isEventChoice(choice)).toBe(expected);
  });

  it.each([
    [evening, null],
    [trip, null],
    [evening, daily],
  ])('stays as it was saved when the time is changed', (when, repeat) => {
    for (const isEvent of [true, false]) {
      const saved = savedEventChoice(isEvent, { plan: when, repeat });
      expect(isEventChoice({ plan: when, repeat, ...saved })).toBe(isEvent);
    }
  });

  it('is decided again when a saved one starts to repeat, unless the user chose', () => {
    const saved = savedEventChoice(true, { plan: evening, repeat: null });
    expect(isEventChoice({ plan: evening, repeat: daily, ...saved })).toBe(false);
    const birthday = savedEventChoice(true, { plan: evening, repeat: daily });
    expect(isEventChoice({ plan: evening, repeat: daily, ...birthday })).toBe(true);
  });
});

describe('suggestPlan', () => {
  it.each([
    ['2026-12-29T10:10:00Z', 45, '2026-12-29T17:30', '2026-12-29T18:15'],
    ['2026-12-29T10:30:00Z', null, '2026-12-29T18:00', '2026-12-29T18:30'],
    ['2026-12-29T16:45:00Z', 60, '2026-12-30T00:00', '2026-12-30T01:00'],
    ['2026-12-29T10:10:00Z', 1440, '2026-12-29T17:30', '2026-12-30T17:29'],
  ])('at %s for %s minutes', (now, duration, start, end) => {
    expect(suggestPlan(duration, new Date(now), timeZone)).toEqual(plan(start, end));
  });

  it.each([
    ['a later date', { date: '2026-12-31' }, '2026-12-31T17:30', '2026-12-31T18:00'],
    ['a past date', { date: '2026-12-20' }, '2026-12-29T17:30', '2026-12-29T18:00'],
    [
      'a date and time',
      { date: '2026-12-31', time: '23:45' },
      '2026-12-31T23:45',
      '2027-01-01T00:15',
    ],
  ])('for %s', (_name, wanted, start, end) => {
    const now = new Date('2026-12-29T10:10:00Z');
    expect(suggestPlan(null, now, timeZone, wanted)).toEqual(plan(start, end));
  });
});

describe('changing a plan', () => {
  it('keeps the length when the date or start changes', () => {
    expect(setDate(evening, '2026-12-31')).toEqual(plan('2026-12-31T18:00', '2026-12-31T19:00'));
    expect(setStartTime(evening, '23:30')).toEqual(plan('2026-12-29T23:30', '2026-12-30T00:30'));
  });

  it('treats an earlier end as the next day', () => {
    expect(setEndTime(evening, '20:15').end).toBe('2026-12-29T20:15');
    const overnight = setEndTime(evening, '01:00');
    expect(overnight.end).toBe('2026-12-30T01:00');
    expect(setEndTime(overnight, '19:00').end).toBe('2026-12-29T19:00');
    expect(setDate(overnight, '2026-12-31').end).toBe('2027-01-01T01:00');
  });
});

describe('a plan of several days', () => {
  const trip = setEndDate(evening, '2027-01-01');

  it('keeps its last day when a time changes, and its length when the start moves', () => {
    expect(trip).toEqual(plan('2026-12-29T18:00', '2027-01-01T19:00'));
    expect(setEndTime(trip, '08:00').end).toBe('2027-01-01T08:00');
    expect(setDate(trip, '2026-12-30').end).toBe('2027-01-02T19:00');
    expect(setStartTime(trip, '20:00').end).toBe('2027-01-01T21:00');
  });

  it('is long from a day on', () => {
    expect(isLong(trip)).toBe(true);
    expect(isLong(plan('2026-12-29T18:00', '2026-12-30T18:00'))).toBe(true);
    expect(isLong(plan('2026-12-29T18:00', '2026-12-30T17:59'))).toBe(false);
  });

  it("can't end before it starts, or repeat", () => {
    const now = new Date('2026-12-29T12:00:00+07:00');
    const daily: Repeat = { pattern: { unit: 'day', interval: 1 }, endDate: null };
    expect(findPlanError(trip, null, now)).toBeUndefined();
    expect(findPlanError(setEndDate(evening, '2026-12-28'), null, now)).toBe('noLength');
    expect(findPlanError(trip, daily, now)).toBe('longRepeat');
  });
});

it('refuses a plan with no length, or one that is already over', () => {
  const at = (time: string) => new Date(`2026-12-29T${time}:00+07:00`);
  expect(findPlanError(setEndTime(evening, '18:00'), null, at('12:00'))).toBe('noLength');
  expect(findPlanError(evening, null, at('12:00'))).toBeUndefined();
  expect(findPlanError(evening, null, at('18:59'))).toBeUndefined();
  expect(findPlanError(evening, null, at('19:00'))).toBe('over');
});

it('refuses a repeat that ends before its first date', () => {
  const until = (endDate: string): Repeat => ({ pattern: { unit: 'day', interval: 1 }, endDate });
  const now = new Date('2026-12-29T12:00:00+07:00');
  expect(findPlanError(evening, until('2026-12-28'), now)).toBe('noDates');
  expect(findPlanError(evening, until('2026-12-29'), now)).toBeUndefined();
});

describe('firstPlan', () => {
  // 29 December 2026 is a Tuesday.
  const first = (pattern: Pattern, now = '2026-12-29T12:00:00+07:00') =>
    firstPlan(evening, { pattern, endDate: null }, new Date(now)).start;

  it('is on the first date that fits', () => {
    expect(first({ unit: 'week', interval: 1, weekdays: [2] })).toBe('2026-12-29T18:00');
    expect(first({ unit: 'week', interval: 1, weekdays: [5] })).toBe('2027-01-01T18:00');
    expect(first({ unit: 'month', interval: 1, day: 31 })).toBe('2026-12-31T18:00');
  });

  it('is the next one, in step, if the time has passed today', () => {
    const night = '2026-12-29T19:00:00+07:00';
    expect(first({ unit: 'day', interval: 1 }, night)).toBe('2026-12-30T18:00');
    expect(first({ unit: 'week', interval: 2, weekdays: [2] }, night)).toBe('2027-01-12T18:00');
  });

  it('gives up its search on a plan without a length', () => {
    const empty = plan('2026-12-29T18:00', '2026-12-29T18:00');
    const repeat: Repeat = { pattern: { unit: 'day', interval: 1 }, endDate: null };
    expect(firstPlan(empty, repeat, new Date('2027-02-01T00:00Z'))).toEqual(empty);
  });
});

it('is now from its start and overdue from its end', () => {
  const stateAt = (time: string) =>
    planState(planMoments(evening), new Date(`2026-12-29T${time}+07:00`));
  expect(stateAt('17:59:59')).toBe('upcoming');
  expect(stateAt('18:00:00')).toBe('now');
  expect(stateAt('18:59:59')).toBe('now');
  expect(stateAt('19:00:00')).toBe('overdue');
});

it('keeps the same moments in another time zone', () => {
  const inTokyo = movePlanTo(evening, 'Asia/Tokyo');
  expect(inTokyo).toEqual(plan('2026-12-29T20:00', '2026-12-29T21:00', 'Asia/Tokyo'));
  expect(planMoments(inTokyo)).toEqual(planMoments(evening));
});

it('never ends before it starts when a clock change skips the start', () => {
  const { start, end } = planMoments(
    plan('2026-03-08T02:30', '2026-03-08T03:15', 'America/New_York'),
  );
  expect(end).toEqual(start);
});

it('has no plan unless every part is set', () => {
  const none = { plannedStart: null, plannedEnd: null, plannedTimeZone: null };
  expect(planOf(none)).toBeNull();
  expect(planOf({ ...none, plannedStart: evening.start })).toBeNull();
});

describe('shareOf', () => {
  const at = (time: string) => new Date(`2026-12-29T${time}:00Z`);
  const plan = { start: at('10:00'), end: at('11:00') };

  it('tells how much of the time has passed', () => {
    expect(shareOf(plan, at('10:15'))).toBe(0.25);
  });

  it('stays between 0 and 1', () => {
    expect(shareOf(plan, at('09:00'))).toBe(0);
    expect(shareOf(plan, at('12:00'))).toBe(1);
  });

  it('works for a plan without a length', () => {
    expect(shareOf({ start: at('10:00'), end: at('10:00') }, at('09:59'))).toBe(0);
    expect(shareOf({ start: at('10:00'), end: at('10:00') }, at('10:00'))).toBe(1);
  });
});

it('knows what begins after today, by the day on the phone', () => {
  const day = { today: '2026-12-30', timeZone: 'Asia/Bangkok' };
  const from = (plannedStart: string, plannedEnd: string, plannedTimeZone = 'Asia/Bangkok') =>
    isForLater({ plannedStart, plannedEnd, plannedTimeZone }, day);
  expect(from('2026-12-31T00:10', '2026-12-31T01:00')).toBe(true);
  expect(from('2026-12-30T23:50', '2026-12-31T01:00')).toBe(false);
  expect(from('2026-12-29T23:00', '2026-12-30T07:00')).toBe(false);
  // Still 23:30 on the 30th in Bangkok.
  expect(from('2026-12-31T01:30', '2026-12-31T02:00', 'Asia/Tokyo')).toBe(false);
  expect(isForLater({ plannedStart: null, plannedEnd: null, plannedTimeZone: null }, day)).toBe(
    false,
  );
});
