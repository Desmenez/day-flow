import { translate } from '@/i18n/translate';

import { describePlan } from './describe-plan';

const describeAt = (start: string, end: string, timeZone = 'Asia/Bangkok') =>
  describePlan(
    { start, end, timeZone: 'Asia/Bangkok' },
    {
      now: new Date('2026-12-29T12:00:00+07:00'),
      timeZone,
      language: 'en',
      t: (key, values) => translate('en', key, values),
    },
  );

it.each([
  ['2026-12-29T18:00', '2026-12-29T19:00', 'upcoming', 'Today', '18:00–19:00'],
  ['2026-12-29T11:00', '2026-12-29T13:00', 'now', 'Today', '11:00–13:00'],
  ['2026-12-28T18:00', '2026-12-28T19:00', 'overdue', 'Yesterday', '18:00–19:00'],
  ['2026-12-30T23:00', '2026-12-31T01:00', 'upcoming', 'Tomorrow', '23:00–01:00 (+1 day)'],
  ['2026-12-28T08:00', '2026-12-30T18:00', 'now', 'Yesterday', '08:00 – Wed 30 Dec, 18:00'],
])('describes %s to %s', (start, end, state, day, time) => {
  expect(describeAt(start, end)).toEqual({ state, day, time });
});

it('shows local time first when the phone is in another time zone', () => {
  expect(describeAt('2026-12-29T22:30', '2026-12-29T23:30', 'Asia/Tokyo')).toEqual({
    state: 'upcoming',
    day: 'Tomorrow',
    time: '00:30–01:30 · 22:30 in Bangkok',
  });
  // Jakarta's clocks show the same time.
  expect(describeAt('2026-12-29T22:30', '2026-12-29T23:30', 'Asia/Jakarta').time).toBe(
    '22:30–23:30',
  );
});
