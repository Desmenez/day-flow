import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { translate } from '@/i18n/translate';

import type { CalendarItem } from './calendar';
import { describeNight, isFromNightBefore } from './night';

const item = (start: string, end: string, isLong = false): CalendarItem => ({
  activity: {} as ActivitySummary,
  start,
  end,
  isLong,
  overlaps: false,
});
const describeOn = (date: string, one: CalendarItem) =>
  describeNight(one, date, {
    today: '2026-12-29',
    language: 'en',
    t: (key, values) => translate('en', key, values),
  });

it('says on which day an activity ends or began', () => {
  const party = item('2026-12-29T21:00', '2026-12-30T01:30');
  expect(describeOn('2026-12-29', party)).toEqual({
    side: 'after',
    text: 'Ends tomorrow at 01:30',
  });
  expect(describeOn('2026-12-30', party)).toEqual({
    side: 'before',
    text: 'Until 01:30',
    from: 'From Tue 29 Dec, 21:00',
  });
  expect(describeOn('2026-12-31', item('2026-12-31T21:00', '2027-01-01T01:30'))?.text).toBe(
    'Ends the next day at 01:30',
  );
});

it('says nothing about other activities', () => {
  expect(describeOn('2026-12-29', item('2026-12-29T18:00', '2026-12-29T19:00'))).toBeUndefined();
  expect(describeOn('2026-12-29', item('2026-12-29T22:00', '2026-12-30T00:00'))).toBeUndefined();
  expect(describeOn('2026-12-29', item('2026-12-29T08:00', '2026-12-31T18:00', true))).toBe(
    undefined,
  );
});

it('finds what is still going on from the night before', () => {
  const party = item('2026-12-29T21:00', '2026-12-30T01:30');
  expect(isFromNightBefore(party, '2026-12-30')).toBe(true);
  expect(isFromNightBefore(party, '2026-12-29')).toBe(false);
  expect(isFromNightBefore(party, '2026-12-31')).toBe(false);
  expect(isFromNightBefore(item('2026-12-29T22:00', '2026-12-30T00:00'), '2026-12-30')).toBe(false);
  expect(isFromNightBefore(item('2026-12-29T08:00', '2026-12-30T18:00', true), '2026-12-30')).toBe(
    false,
  );
});
