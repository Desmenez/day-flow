import type { Plan } from '@/db/repositories/activity-repository';
import type { Repeat } from '@/db/repositories/occurrences';
import type { Pattern } from '@/utils/recurrence';

import {
  findPlanError,
  firstPlan,
  movePlanTo,
  planMoments,
  planOf,
  planState,
  setDate,
  setEndTime,
  setStartTime,
  suggestPlan,
} from './plan';

const timeZone = 'Asia/Bangkok';
const plan = (start: string, end: string, zone = timeZone): Plan => ({
  start,
  end,
  timeZone: zone,
});
const evening = plan('2026-12-29T18:00', '2026-12-29T19:00');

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
