import { translate, type Language } from '@/i18n/translate';

import { titleOf } from './day-title';

const title = (date: string, language: Language = 'en') =>
  titleOf(date, {
    now: new Date('2026-12-29T14:20:00+07:00'),
    timeZone: 'Asia/Bangkok',
    language,
    t: (key, params) => translate(language, key, params),
  });

it('names today and the days beside it', () => {
  expect(title('2026-12-29')).toEqual({
    title: 'Today',
    subtitle: 'Tuesday 29 December',
    short: 'Today',
    shortDetail: 'Tue 29 Dec',
  });
  expect(title('2026-12-30').title).toBe('Tomorrow');
  expect(title('2026-12-28').title).toBe('Yesterday');
});

it('says how far away other days are', () => {
  expect(title('2026-12-31')).toEqual({
    title: 'Thursday',
    subtitle: '31 December · in 2 days',
    short: 'Thu 31 Dec',
    shortDetail: 'in 2 days',
  });
  expect(title('2026-12-26').subtitle).toBe('26 December · 3 days ago');
  expect(title('2027-01-05').subtitle).toBe('5 January 2027 · in 7 days');
});

it('uses Thai names and years', () => {
  expect(title('2026-12-29', 'th').title).toBe('วันนี้');
  expect(title('2027-01-05', 'th').subtitle).toContain('2570 · อีก 7 วัน');
});
