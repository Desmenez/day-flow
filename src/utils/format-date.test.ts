import {
  formatDateRange,
  formatDay,
  formatLongDay,
  formatMoment,
  formatMonth,
  formatMonthName,
  formatShortRange,
  formatWeekday,
  formatYear,
} from './format-date';

const lateEveningUtc = new Date('2026-12-27T17:30:00Z');

it('uses the calendar day of the given time zone', () => {
  const moment = (timeZone: string) => formatMoment(lateEveningUtc, { language: 'en', timeZone });
  expect(moment('Asia/Bangkok')).toMatch(/28 Dec/);
  expect(moment('UTC')).toMatch(/27 Dec/);
});

it('names a day in full, with the year only if it is another one', () => {
  expect(formatLongDay('2026-12-28', '2026-12-29', 'en')).toEqual({
    weekday: 'Monday',
    day: '28 December',
    full: 'Monday 28 December',
  });
  expect(formatLongDay('2027-01-01', '2026-12-29', 'en').day).toBe('1 January 2027');
  const thai = formatLongDay('2026-12-28', '2026-12-29', 'th');
  expect(thai.full).toContain('จันทร์');
  expect(thai.full).toContain('28 ธันวาคม');
});

it('shows a moment with a 24-hour time', () => {
  const moment = (language: 'en' | 'th') =>
    formatMoment(lateEveningUtc, { language, timeZone: 'Asia/Bangkok' });
  expect(moment('en')).toMatch(/28 Dec.*00:30/);
  expect(moment('th')).toMatch(/28 ธ\.ค\..*00:30/);
});

it('shows a date, with the year only if it is another year', () => {
  expect(formatDay('2026-12-29', '2026-12-28', 'en')).toMatch(/^Tue,? 29 Dec$/);
  expect(formatDay('2027-01-01', '2026-12-28', 'en')).toMatch(/^Fri,? 1 Jan 2027$/);
  expect(formatDay('2027-01-01', '2026-12-28', 'th')).toMatch(/1 ม\.ค\. (พ\.ศ\. )?2570$/);
});

it('names weeks, months and weekdays', () => {
  const week = (today: string) =>
    formatDateRange('2026-12-28', '2027-01-03', today, 'en').replace(/\u00A0/g, ' ');
  expect(week('2026-12-28')).toBe('28 Dec – 3 Jan 2027');
  expect(week('2027-01-01')).toBe('28 Dec – 3 Jan');
  expect(formatMonth('2026-12-29', 'en')).toBe('December 2026');
  expect(formatMonth('2026-12-29', 'th')).toMatch(/ธันวาคม (พ\.ศ\. )?2569$/);
  expect(formatWeekday('2026-12-29', 'en')).toBe('Tue');
  expect(formatWeekday('2026-12-29', 'th')).toBe('อ');
});

it('names a month and its year apart', () => {
  expect([formatMonthName('2026-12-29', 'en'), formatYear('2026-12-29', 'en')]).toEqual([
    'December',
    '2026',
  ]);
  expect([formatMonthName('2026-12-29', 'th'), formatYear('2026-12-29', 'th')]).toEqual([
    'ธันวาคม',
    '2569',
  ]);
});

it('writes a short week', () => {
  const week = (first: string, last: string, language: 'en' | 'th' = 'en') =>
    formatShortRange(first, last, '2026-12-30', language).replace(/\u00A0/g, ' ');
  expect(week('2026-12-20', '2026-12-26')).toBe('20–26 Dec');
  expect(week('2026-12-20', '2026-12-26', 'th')).toBe('20–26 ธ.ค.');
  expect(week('2026-12-27', '2027-01-02')).toBe('27 Dec – 2 Jan');
  expect(week('2025-12-21', '2025-12-27')).toBe('21–27 Dec 2025');
});
