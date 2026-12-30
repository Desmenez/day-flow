import type { Plan } from '@/db/repositories/activity-repository';
import { translate } from '@/i18n/translate';
import type { Translate } from '@/i18n/use-i18n';

import {
  describeReminder,
  describeReminderChoice,
  listReminders,
  MAX_REMINDERS,
  reminderMoment,
  REMINDER_CHOICES,
  selectReminders,
  TOP_UP_ID,
} from './reminders';

const t: Translate = (key, values) => translate('en', key, values);
const plan = (start: string, end: string, timeZone = 'Asia/Bangkok'): Plan => ({
  start,
  end,
  timeZone,
});

it('describes every choice', () => {
  expect(REMINDER_CHOICES.map((minutes) => describeReminder(minutes, t))).toEqual([
    'None',
    'At the start',
    '10 min before',
    '30 min before',
    '1 h before',
    '1 day before',
  ]);
});

it('says it when a reminder is an alarm', () => {
  expect(describeReminderChoice(10, true, t)).toBe('Alarm: 10 min before');
  expect(describeReminderChoice(10, false, t)).toBe('10 min before');
  expect(describeReminderChoice(null, true, t)).toBe('None');
});

describe('reminderMoment', () => {
  const moment = (p: Plan, minutes: number) => reminderMoment(p, minutes).toISOString();

  it.each([
    [0, '2026-12-29T11:00:00.000Z'],
    [10, '2026-12-29T10:50:00.000Z'],
    [1440, '2026-12-28T11:00:00.000Z'],
  ])('is %s minutes before the start', (minutes, expected) => {
    expect(moment(plan('2026-12-29T18:00', '2026-12-29T19:00'), minutes)).toBe(expected);
  });

  it('counts real minutes when the clocks change before the start', () => {
    // 02:00 becomes 03:00 in New York on 14 March 2027.
    const morning = plan('2027-03-14T03:10', '2027-03-14T04:00', 'America/New_York');
    expect(moment(morning, 30)).toBe('2027-03-14T06:40:00.000Z');
  });
});

describe('listReminders', () => {
  const activity = (p: Plan | null, reminderMinutes: number | null) => ({
    id: 'a',
    title: 'Fried rice',
    plannedStart: p?.start ?? null,
    plannedEnd: p?.end ?? null,
    plannedTimeZone: p?.timeZone ?? null,
    reminderMinutes,
  });
  const evening = plan('2026-12-29T18:00', '2026-12-29T19:00');
  const bodyOf = (p: Plan, minutes: number, timeZone = 'Asia/Bangkok', language = 'en' as const) =>
    listReminders([activity(p, minutes)], { timeZone, language, t })[0]?.body;

  it('leaves out activities without a reminder or a plan', () => {
    const options = { timeZone: 'Asia/Bangkok', language: 'en', t } as const;
    expect(listReminders([activity(evening, null), activity(null, 10)], options)).toEqual([]);
    expect(listReminders([activity(evening, 10)], options)).toEqual([
      {
        activityId: 'a',
        at: new Date('2026-12-29T10:50:00Z'),
        title: 'Fried rice',
        body: '18:00–19:00',
      },
    ]);
  });

  it('says which reminders are alarms', () => {
    const options = { timeZone: 'Asia/Bangkok', language: 'en', t } as const;
    const isAlarm = (activities: Parameters<typeof listReminders>[0]) =>
      listReminders(activities, options).map((reminder) => reminder.isAlarm);
    const planned = activity(evening, 0);
    expect(
      isAlarm([
        { ...planned, isAlarm: true },
        { ...planned, isAlarm: false },
      ]),
    ).toEqual([true, undefined]);
    // "None" was chosen after an alarm.
    expect(isAlarm([{ ...planned, isAlarm: true, reminderMinutes: null }])).toEqual([]);
  });

  it('names the day as it will be when the reminder arrives', () => {
    expect(bodyOf(evening, 1440)).toBe('Tomorrow, 18:00–19:00');
    expect(bodyOf(plan('2026-12-30T00:05', '2026-12-30T01:00'), 10)).toBe('Tomorrow, 00:05–01:00');
    expect(bodyOf(plan('2026-12-30T00:05', '2026-12-30T01:00'), 0)).toBe('00:05–01:00');
  });

  it('uses the clock where the phone is', () => {
    expect(bodyOf(evening, 10, 'Asia/Tokyo')).toBe('20:00–21:00 · 18:00 in Bangkok');
  });
});

describe('selectReminders', () => {
  const HOUR = 60 * 60_000;
  const now = new Date('2026-12-29T00:00Z');
  const reminder = (hours: number) => ({
    activityId: `h${hours}`,
    at: new Date(now.getTime() + hours * HOUR),
    title: '',
    body: '',
  });
  const topUp = { title: 'Open Dayflow', body: '' };
  const select = (planned: number[], later: number[] = []) =>
    selectReminders(planned.map(reminder), later.map(reminder), now, topUp).map((r) => [
      r.activityId,
      (r.at.getTime() - now.getTime()) / HOUR,
    ]);

  it('keeps everything if nothing is left out', () => {
    expect(select([5, -3])).toEqual([
      ['h-3', -3],
      ['h5', 5],
    ]);
  });

  it('adds a reminder to open Dayflow a day before the first that is left out', () => {
    expect(select([5], [2000, 1500])).toEqual([
      ['h5', 5],
      [TOP_UP_ID, 1476],
    ]);
  });

  it('takes the nearest when there are too many', () => {
    const hours = Array.from({ length: MAX_REMINDERS + 20 }, (_, index) => 400 - index);
    const selected = select([-1, ...hours], [2000]);
    expect(selected).toHaveLength(MAX_REMINDERS + 2);
    expect(selected[0]).toEqual(['h-1', -1]);
    expect(selected[1]).toEqual(['h81', 81]);
    expect(selected.at(-2)).toEqual(['h380', 380]);
    expect(selected.at(-1)).toEqual([TOP_UP_ID, 381 - 24]);
  });
});
