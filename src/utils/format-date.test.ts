import {
  formatDateRange,
  formatDay,
  formatDayHeading,
  formatMoment,
  formatMonth,
  formatWeekday,
} from './format-date';

const lateEveningUtc = new Date('2026-12-27T17:30:00Z');

it('uses the calendar day of the given time zone', () => {
  const heading = (timeZone: string) =>
    formatDayHeading(lateEveningUtc, { language: 'en', timeZone });

  expect(heading('Asia/Bangkok')).toMatch(/Monday.*28 December/);
  expect(heading('UTC')).toMatch(/Sunday.*27 December/);
});

it('formats in Thai', () => {
  const heading = formatDayHeading(lateEveningUtc, { language: 'th', timeZone: 'Asia/Bangkok' });
  expect(heading).toContain('จันทร์');
  expect(heading).toContain('28 ธันวาคม');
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
