import { translate } from '@/i18n/translate';

import type { CalendarItem } from './calendar';
import { describeLongDay } from './long-day';

it('says which day of a trip it is, and the time that matters then', () => {
  const trip = { start: '2026-12-30T08:00', end: '2027-01-01T18:00' } as CalendarItem;
  const describe = (date: string) =>
    describeLongDay(trip, date, {
      today: '2026-12-29',
      language: 'en',
      t: (key, values) => translate('en', key, values),
    });
  expect(describe('2026-12-30')).toBe('Day 1 of 3 · from 08:00');
  expect(describe('2026-12-31')).toBe('Day 2 of 3 · until Fri, 1 Jan 2027, 18:00');
  expect(describe('2027-01-01')).toBe('Day 3 of 3 · until 18:00');
});
