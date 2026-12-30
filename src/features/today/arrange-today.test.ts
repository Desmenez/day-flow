import type { ActivitySummary } from '@/db/repositories/activity-repository';

import { arrangeToday, countEntries, isBeingDone, type TodayEntry } from './arrange-today';

const day = { today: '2026-12-29', timeZone: 'Asia/Bangkok' };
const at = (time: string) => new Date(`2026-12-29T${time}:00+07:00`);
const planned = (id: string, start: string, end: string) =>
  ({
    id,
    status: 'planned',
    startedAt: null,
    plannedStart: `2026-12-29T${start}`,
    plannedEnd: `2026-12-29T${end}`,
    plannedTimeZone: 'Asia/Bangkok',
  }) as ActivitySummary;
const started = (id: string, time: string, start?: string, end?: string) =>
  ({
    ...(start && end ? planned(id, start, end) : { id, plannedStart: null }),
    status: 'in_progress',
    startedAt: at(time),
  }) as ActivitySummary;

const idsOf = (entry?: TodayEntry) =>
  entry &&
  (entry.kind === 'running'
    ? `running ${entry.activity.id}`
    : entry.group.map(({ activity }) => activity.id).join(' + '));
function arrange(sections: Partial<Parameters<typeof arrangeToday>[0]>, now: string) {
  const { first, later, missed, fromEarlierDays, showsTomorrow } = arrangeToday(
    { inProgress: [], overdue: [], today: [], ...sections },
    at(now),
    day,
  );
  return {
    first: idsOf(first),
    later: later.map(idsOf),
    missed: missed.map(({ id }) => id),
    fromEarlierDays: fromEarlierDays.map(({ id }) => id),
    showsTomorrow,
  };
}

it('begins with what comes next, however much is overdue', () => {
  const overdue = ['rent', 'photo', 'call'].map((id) => planned(id, '08:00', '08:30'));
  const today = [
    planned('party', '18:00', '20:00'),
    planned('call Mai', '19:00', '19:15'),
    planned('read', '21:00', '21:30'),
  ];
  expect(arrange({ overdue, today }, '12:00')).toEqual({
    first: 'party + call Mai',
    later: ['read'],
    missed: ['rent', 'photo', 'call'],
    fromEarlierDays: [],
    showsTomorrow: false,
  });
});

it('begins with what is being done, the latest first', () => {
  const inProgress = [
    started('left behind', '08:00', '08:00', '08:30'),
    started('work', '09:00', '09:00', '17:00'),
    started('tea', '11:50'),
  ];
  const today = [planned('gym', '18:00', '19:00')];
  expect(arrange({ inProgress, today }, '12:00')).toEqual({
    first: 'running tea',
    later: ['running work', 'gym'],
    missed: ['left behind'],
    fromEarlierDays: [],
    showsTomorrow: false,
  });
});

it('shows tomorrow when little is left', () => {
  expect(arrange({}, '12:00')).toMatchObject({ first: undefined, later: [], showsTomorrow: true });
  const today = [planned('gym', '18:00', '19:00'), planned('read', '21:00', '21:30')];
  expect(arrange({ today }, '12:00').showsTomorrow).toBe(true);
});

it('knows how long something started is still being done', () => {
  const running = (activity: ActivitySummary, now: string) => isBeingDone(activity, at(now));
  // Until the planned end.
  expect(running(started('a', '09:00', '09:00', '12:00'), '11:59')).toBe(true);
  expect(running(started('a', '09:00', '09:00', '12:00'), '12:00')).toBe(false);
  // Started late: as long as it takes.
  expect(running(started('a', '14:00', '09:00', '12:00'), '16:59')).toBe(true);
  expect(running(started('a', '14:00', '09:00', '12:00'), '17:00')).toBe(false);
  // At least an hour, also without a plan.
  expect(running(started('a', '14:00', '09:00', '09:10'), '14:59')).toBe(true);
  expect(running(started('a', '14:00'), '14:59')).toBe(true);
  expect(running(started('a', '14:00'), '15:00')).toBe(false);
});

it('counts every activity of a shared time', () => {
  const { later } = arrangeToday(
    {
      inProgress: [started('work', '09:00', '09:00', '17:00'), started('tea', '11:50')],
      overdue: [],
      today: [planned('party', '18:00', '20:00'), planned('call', '19:00', '19:15')],
    },
    at('12:00'),
    day,
  );
  expect(countEntries(later)).toBe(3);
});

it('keeps what is left of earlier days apart from what is left of today', () => {
  const onDate = (activity: ActivitySummary, date: string) => ({
    ...activity,
    plannedStart: `${date}T07:00`,
    plannedEnd: `${date}T07:20`,
  });
  const smoothie = started('', '08:00', '07:00', '07:20');
  const inProgress = [
    // Today's, which was started the evening before.
    { ...smoothie, id: 'today', startedAt: new Date('2026-12-28T20:04:00+07:00') },
    { ...onDate(smoothie, '2026-12-30'), id: 'tomorrow' },
    { ...started('no plan', '08:00'), startedAt: new Date('2026-12-28T08:00:00+07:00') },
  ];
  const overdue = [onDate(planned('old', '07:00', '07:20'), '2026-12-27')];
  const fits = arrange({ inProgress, overdue }, '12:00');
  expect(fits.missed).toEqual(['today']);
  // Tomorrow's was started too, but it isn't for today.
  expect(fits).toMatchObject({ first: undefined, later: [], showsTomorrow: true });
  expect(fits.fromEarlierDays).toEqual(['no plan', 'old']);
});

it('leaves what began last night to the day before', () => {
  const night = { ...planned('night', '', ''), plannedStart: '2026-12-28T23:00' };
  const overdue = [{ ...night, plannedEnd: '2026-12-29T01:00' }];
  expect(arrange({ overdue }, '02:00')).toMatchObject({ missed: [], fromEarlierDays: ['night'] });
});
