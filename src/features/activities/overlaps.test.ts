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
  const found = findOverlaps(plan, [
    activity('before', '17:00', '18:00'),
    activity('into the start', '17:00', '18:01'),
    activity('inside', '18:10', '18:20', 'in_progress'),
    activity('done', '18:10', '18:20', 'completed'),
    activity('after', '19:00', '20:00'),
    { id: 'never planned', status: 'in_progress' } as ActivitySummary,
  ]);
  expect(found.map(({ id }) => id)).toEqual(['into the start', 'inside']);
});

it('searches some days around the dates', () => {
  expect(searchRange('2026-12-31', '2027-01-01')).toEqual(['2026-12-28T00:00', '2027-01-04T00:00']);
});
