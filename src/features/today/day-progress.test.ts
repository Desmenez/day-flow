import type { ActivitySummary } from '@/db/repositories/activity-repository';

import { progressOf } from './day-progress';

const day = { today: '2026-12-30', timeZone: 'Asia/Bangkok' };
const plan = (status: string, start = '2026-12-30T07:00', end = '2026-12-30T07:20') =>
  ({
    status,
    startedAt: null,
    plannedStart: start,
    plannedEnd: end,
    plannedTimeZone: 'Asia/Bangkok',
  }) as ActivitySummary;
const unplanned = (status: string, startedAt: string) =>
  ({ status, startedAt: new Date(startedAt), plannedStart: null }) as ActivitySummary;

it('counts what is completed, without what was skipped', () => {
  const left = [plan('planned'), plan('in_progress')];
  expect(progressOf(left, [plan('completed'), plan('skipped')], day)).toEqual({
    done: 1,
    total: 3,
  });
  expect(progressOf([], [plan('skipped')], day)).toEqual({ done: 0, total: 0 });
});

it("doesn't count tomorrow's plan that was completed early as one of today", () => {
  const early = plan('completed', '2026-12-31T07:00', '2026-12-31T07:20');
  // Today's was started the evening before.
  const left = [{ ...plan('in_progress'), startedAt: new Date('2026-12-29T20:04:00+07:00') }];
  expect(progressOf(left, [early], day)).toEqual({ done: 0, total: 1 });
});

it("doesn't count what is left from earlier days, or completed late", () => {
  const old = (status: string) => plan(status, '2026-12-28T07:00', '2026-12-28T07:20');
  expect(progressOf([old('planned')], [old('completed')], day)).toEqual({ done: 0, total: 0 });
});

it('counts a trip on the day it ends', () => {
  const trip = (end: string) => plan('completed', '2026-12-27T09:00', end);
  const finished = [trip('2026-12-30T18:00'), trip('2026-12-31T18:00')];
  expect(progressOf([], finished, day)).toEqual({ done: 1, total: 1 });
});

it('counts what was done today without a plan', () => {
  const late = unplanned('completed', '2026-12-29T23:50:00+07:00');
  const left = [
    unplanned('in_progress', '2026-12-30T08:00:00+07:00'),
    unplanned('in_progress', '2026-12-28T08:00:00+07:00'),
  ];
  expect(progressOf(left, [late], day)).toEqual({ done: 1, total: 2 });
});

it("uses the day on the phone, not the one in the plan's time zone", () => {
  // 08:00 on the 31st in Tokyo is 06:00 in Bangkok, and 00:30 there is still the 30th.
  const tokyo = (start: string, end: string) =>
    ({ ...plan('completed', start, end), plannedTimeZone: 'Asia/Tokyo' }) as ActivitySummary;
  expect(progressOf([], [tokyo('2026-12-31T00:30', '2026-12-31T01:00')], day).done).toBe(1);
  expect(progressOf([], [tokyo('2026-12-31T08:00', '2026-12-31T09:00')], day).done).toBe(0);
});
