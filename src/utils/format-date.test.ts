import { formatDayHeading, formatMoment } from './format-date';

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
