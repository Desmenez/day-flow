import { translate, type Language } from '@/i18n/translate';
import type { Pattern } from '@/utils/recurrence';

import { describeRepeat, usesLastDay } from './describe-repeat';

const describeIn = (language: Language, pattern: Pattern, endDate: string | null = null) =>
  describeRepeat(
    { pattern, endDate },
    { language, today: '2026-12-29', t: (key, values) => translate(language, key, values) },
  );

it.each<[Pattern, string, string]>([
  [{ unit: 'day', interval: 1 }, 'Every day', 'ทุกวัน'],
  [{ unit: 'day', interval: 3 }, 'Every 3 days', 'ทุก 3 วัน'],
  [{ unit: 'week', interval: 1, weekdays: [3, 1] }, 'Every Mon, Wed', 'ทุกวันจันทร์, พุธ'],
  [{ unit: 'week', interval: 2, weekdays: [7] }, 'Every 2 weeks on Sun', 'ทุก 2 สัปดาห์ วันอาทิตย์'],
  [{ unit: 'month', interval: 1, day: 31 }, 'Every month on day 31', 'ทุกเดือน วันที่ 31'],
  [{ unit: 'year', interval: 1, month: 2, day: 29 }, 'Every year on 29 Feb', 'ทุกปี วันที่ 29 ก.พ.'],
])('describes %j in both languages', (pattern, english, thai) => {
  expect(describeIn('en', pattern)).toBe(english);
  expect(describeIn('th', pattern)).toBe(thai);
});

it('says when it ends', () => {
  expect(describeIn('en', { unit: 'day', interval: 1 }, '2027-03-31')).toMatch(
    /^Every day · until .*31 Mar/,
  );
});

it('knows which patterns need the last day of a short month', () => {
  expect(usesLastDay({ unit: 'month', interval: 1, day: 28 })).toBe(false);
  expect(usesLastDay({ unit: 'month', interval: 1, day: 29 })).toBe(true);
  expect(usesLastDay({ unit: 'year', interval: 1, month: 2, day: 29 })).toBe(true);
  expect(usesLastDay({ unit: 'year', interval: 1, month: 3, day: 31 })).toBe(false);
});
