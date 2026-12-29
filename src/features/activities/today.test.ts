import type { ActivitySummary } from '@/db/repositories/activity-repository';

import { groupPlanned, startOfToday } from './today';

const activity = (id: string, start: string, end: string, timeZone = 'Asia/Bangkok') =>
  ({
    id,
    seriesId: null as string | null,
    plannedStart: start,
    plannedEnd: end,
    plannedTimeZone: timeZone,
  }) as ActivitySummary;

const ids = (activities: ActivitySummary[]) => activities.map(({ id }) => id);

function group(planned: ActivitySummary[], now: string, timeZone = 'Asia/Bangkok') {
  const { overdue, today, upcoming } = groupPlanned(planned, new Date(now), timeZone);
  return {
    overdue: ids(overdue),
    today: ids(today),
    upcoming: upcoming.map(({ date, activities }) => [date, ...ids(activities)]),
  };
}

it('sorts activities into sections in time order', () => {
  const planned = [
    activity('evening', '2026-12-29T18:00', '2026-12-29T19:00'),
    activity('running', '2026-12-29T11:30', '2026-12-29T12:30'),
    activity('missed', '2026-12-29T09:00', '2026-12-29T10:00'),
    activity('last week', '2026-12-22T09:00', '2026-12-22T10:00'),
    activity('friday late', '2027-01-01T20:00', '2027-01-01T21:00'),
    activity('friday early', '2027-01-01T08:00', '2027-01-01T09:00'),
    activity('tomorrow', '2026-12-30T00:00', '2026-12-30T00:30'),
  ];
  expect(group(planned, '2026-12-29T12:00:00+07:00')).toEqual({
    overdue: ['last week', 'missed'],
    today: ['running', 'evening'],
    upcoming: [
      ['2026-12-30', 'tomorrow'],
      ['2027-01-01', 'friday early', 'friday late'],
    ],
  });
});

it('shows a repeat once among later days', () => {
  const repeat = (id: string, day: string) =>
    ({
      ...activity(id, `2026-12-${day}T18:00`, `2026-12-${day}T19:00`),
      seriesId: 'series',
    }) as ActivitySummary;
  const planned = [
    repeat('moved', '31'),
    repeat('next', '30'),
    activity('other', '2026-12-31T08:00', '2026-12-31T09:00'),
  ];
  const now = '2026-12-29T12:00:00+07:00';
  expect(group(planned, now).upcoming).toEqual([
    ['2026-12-30', 'next'],
    ['2026-12-31', 'other'],
  ]);
  // Today's is already the next one.
  expect(group([...planned, repeat('today', '29')], now)).toMatchObject({
    today: ['today'],
    upcoming: [['2026-12-31', 'other']],
  });
  // One that is under way doesn't hide the next.
  expect(group([repeat('now', '29'), ...planned], '2026-12-29T18:30:00+07:00')).toMatchObject({
    today: ['now'],
    upcoming: [
      ['2026-12-30', 'next'],
      ['2026-12-31', 'other'],
    ],
  });
});

it('keeps an activity that passes midnight on Today until it ends', () => {
  const planned = [activity('late', '2026-12-29T23:00', '2026-12-30T01:00')];
  const section = (now: string) => {
    const { overdue, today, upcoming } = group(planned, now);
    return overdue.length ? 'overdue' : today.length ? 'today' : upcoming.length ? 'upcoming' : '';
  };
  expect(section('2026-12-28T23:59:59+07:00')).toBe('upcoming');
  expect(section('2026-12-29T00:00:00+07:00')).toBe('today');
  expect(section('2026-12-30T00:30:00+07:00')).toBe('today');
  expect(section('2026-12-30T01:00:00+07:00')).toBe('overdue');
});

it('uses the day in the time zone the phone is in now', () => {
  const planned = [
    activity('bangkok', '2026-12-29T23:00', '2026-12-29T23:30'),
    activity('tokyo', '2026-12-29T23:30', '2026-12-29T23:45', 'Asia/Tokyo'),
  ];
  const now = '2026-12-29T03:00:00Z';
  expect(group(planned, now)).toMatchObject({ today: ['tokyo', 'bangkok'], upcoming: [] });
  expect(group(planned, now, 'Asia/Tokyo')).toMatchObject({
    today: ['tokyo'],
    upcoming: [['2026-12-30', 'bangkok']],
  });
});

it('finds when today began', () => {
  const now = new Date('2026-12-28T17:00:00Z');
  expect(startOfToday(now, 'Asia/Bangkok')).toEqual(now);
  expect(startOfToday(now, 'UTC')).toEqual(new Date('2026-12-28T00:00:00Z'));
});
