import type { ActivitySummary } from '@/db/repositories/activity-repository';

import { foldedOf, groupSameTime, timeOfGroup, withMoments } from './same-time';

const at = (time: string) => (time.includes('T') ? time : `2026-12-29T${time}`);
const activity = (id: string, start: string, end: string, status = 'planned') =>
  ({
    id,
    status,
    plannedStart: at(start),
    plannedEnd: at(end),
    plannedTimeZone: 'Asia/Bangkok',
  }) as ActivitySummary;

const groups = (activities: ActivitySummary[], now = '06:00') =>
  groupSameTime(withMoments(activities), new Date(`${at(now)}:00+07:00`));
const ids = (activities: ActivitySummary[], now?: string) =>
  groups(activities, now).map((group) => group.map(({ activity: { id } }) => id));

it('puts activities that share time together', () => {
  expect(
    ids([
      activity('run', '06:30', '07:15'),
      activity('shake', '07:00', '07:20'),
      // Shares time with the shake only.
      activity('call', '07:15', '07:30'),
      activity('right after', '07:30', '08:00'),
      activity('work', '09:00', '17:00'),
      activity('lunch', '12:00', '13:00'),
      activity('dentist', '15:00', '15:30'),
    ]),
  ).toEqual([['run', 'shake', 'call'], ['right after'], ['work', 'lunch', 'dentist']]);
});

it('leaves out what is over, finished or a trip', () => {
  expect(
    ids(
      [
        activity('trip', '2026-12-28T08:00', '2026-12-30T18:00'),
        activity('missed', '08:00', '09:00'),
        activity('now', '08:30', '10:00'),
        activity('skipped', '09:00', '10:00', 'skipped'),
        activity('done', '09:00', '10:00', 'completed'),
        activity('started', '09:45', '10:30', 'in_progress'),
        { id: 'never planned', status: 'in_progress' } as ActivitySummary,
      ],
      '09:30',
    ),
  ).toEqual([['trip'], ['missed'], ['now', 'started'], ['skipped'], ['done']]);
});

it('gives the time that two share, and all of the time of more', () => {
  const time = (activities: ActivitySummary[]) => {
    const [group = []] = groups(activities);
    const { start, end } = timeOfGroup(group);
    return [start, end].map((moment) => moment.toISOString().slice(11, 16));
  };
  const two = [activity('study', '18:30', '19:30'), activity('exercise', '18:45', '19:00')];
  expect(time(two)).toEqual(['11:45', '12:00']);
  expect(time([...two, activity('call', '19:15', '20:00')])).toEqual(['11:30', '13:00']);
});

it('never folds only one', () => {
  expect([2, 3, 4, 7].map((count) => foldedOf(count, 2))).toEqual([0, 0, 2, 5]);
  expect([1, 2, 3].map((count) => foldedOf(count, 1))).toEqual([0, 0, 2]);
});
