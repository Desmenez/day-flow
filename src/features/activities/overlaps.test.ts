import type { ActivitySummary } from '@/db/repositories/activity-repository';

import { findOverlaps, searchRange } from './overlaps';

const plan = { start: '2026-12-29T18:00', end: '2026-12-29T19:00', timeZone: 'Asia/Bangkok' };
const activity = (id: string, start: string, end: string, status = 'planned') =>
  ({
    id,
    status,
    plannedStart: `2026-12-29T${start}`,
    plannedEnd: `2026-12-29T${end}`,
    plannedTimeZone: 'Asia/Bangkok',
  }) as ActivitySummary;

it('finds unfinished activities that share some of the time', () => {
  const found = findOverlaps(
    [plan],
    [
      activity('before', '17:00', '18:00'),
      activity('into the start', '17:00', '18:01'),
      activity('inside', '18:10', '18:20', 'in_progress'),
      activity('done', '18:10', '18:20', 'completed'),
      activity('after', '19:00', '20:00'),
      { id: 'never planned', status: 'in_progress' } as ActivitySummary,
    ],
  );
  expect(found.map(({ activity: { id } }) => id)).toEqual(['into the start', 'inside']);
});

it('groups the dates of a repeat, and counts each of the plans once', () => {
  const next = { ...plan, start: '2026-12-30T18:00', end: '2026-12-30T19:00' };
  const meeting = (id: string, date: string) =>
    ({
      ...activity(id, '18:30', '19:30'),
      seriesId: 'meeting',
      plannedStart: `${date}T18:30`,
      plannedEnd: `${date}T19:30`,
    }) as ActivitySummary;
  const found = findOverlaps(
    [plan, next],
    [
      meeting('second', '2026-12-30'),
      activity('once', '18:10', '18:20'),
      meeting('first', '2026-12-29'),
      meeting('moved to the same day', '2026-12-29'),
      meeting('elsewhere', '2026-12-31'),
    ],
  );
  expect(found.map(({ activity: { id }, count }) => [id, count])).toEqual([
    ['once', 1],
    ['first', 2],
  ]);
});

it('lets a trip have plans of its own, but not another trip at the same time', () => {
  const trip = { ...plan, end: '2027-01-01T12:00' };
  const other = {
    ...activity('other trip', '08:00', '09:00'),
    plannedEnd: '2026-12-31T08:00',
  } as ActivitySummary;
  const inside = activity('inside', '18:10', '18:20');
  const ids = (plans: (typeof plan)[]) =>
    findOverlaps(plans, [inside, other]).map(({ activity: { id } }) => id);
  expect(ids([trip])).toEqual(['other trip']);
  expect(ids([plan])).toEqual(['inside']);
});

it('searches some days around the dates', () => {
  expect(searchRange('2026-12-31', '2027-01-01')).toEqual(['2026-12-28T00:00', '2027-01-04T00:00']);
});
