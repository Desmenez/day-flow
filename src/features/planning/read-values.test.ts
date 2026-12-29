import { isOtherWeekday, readDate, readReminder, readRepeat, readTime } from './read-values';

const today = '2026-12-29';
const dateFrom = (value: string) => readDate(value, today).date;

describe('readDate', () => {
  it.each([
    '2026-12-30 Wed',
    'Wed 2026-12-30',
    '2026/12/30',
    '2569-12-30 Wed',
    '๒๕๖๙-๑๒-๓๐',
    '30 ธ.ค. 2569',
    '30 ธ.ค.',
    '๓๐ ธ.ค. ๒๕๖๙',
    'วันพุธที่ 30 ธันวาคม พ.ศ. 2569',
    'พุธ 30 ธันวาคม',
    '30 Dec 2026',
    'Wednesday, December 30, 2026',
    'Dec 30th',
  ])('reads %s', (value) => {
    expect(dateFrom(value)).toBe('2026-12-30');
  });

  it('takes the next one when there is no year', () => {
    expect(dateFrom('2 ม.ค.')).toBe('2027-01-02');
    expect(dateFrom('29 Dec')).toBe('2026-12-29');
    expect(dateFrom('29 Feb')).toBeUndefined();
  });

  it('knows every short Thai month', () => {
    const names = 'ม.ค. ก.พ. มี.ค. เม.ย. พ.ค. มิ.ย. ก.ค. ส.ค. ก.ย. ต.ค. พ.ย. ธ.ค.'.split(' ');
    names.forEach((name, index) => {
      expect(dateFrom(`5 ${name} 2570`)).toBe(`2027-${String(index + 1).padStart(2, '0')}-05`);
    });
  });

  it.each(['05/01/2027', '5-1-27', '30 ธ.ค. 69', '2026-02-30', 'tomorrow', 'พรุ่งนี้', '', '30'])(
    'does not guess at %s',
    (value) => {
      expect(dateFrom(value)).toBeUndefined();
    },
  );

  it('notices a weekday that does not fit', () => {
    const differs = (value: string) => {
      const { date = '', weekday } = readDate(value, today);
      return isOtherWeekday(date, weekday);
    };
    expect(differs('2026-12-30 Wed')).toBe(false);
    expect(differs('2026-12-30')).toBe(false);
    expect(differs('วันพุธที่ 30 ธันวาคม')).toBe(false);
    expect(differs('2026-12-30 Thu')).toBe(true);
    expect(differs('วันพฤหัสบดีที่ 30 ธันวาคม')).toBe(true);
  });
});

describe('readTime', () => {
  it.each([
    ['06:30', '06:30'],
    ['6:30', '06:30'],
    ['18.30', '18:30'],
    ['18.30 น.', '18:30'],
    ['๑๘:๓๐', '18:30'],
    ['06:30:00', '06:30'],
    ['6:30 PM', '18:30'],
    ['12:15 am', '00:15'],
    ['24:00', '00:00'],
  ])('reads %s', (value, time) => {
    expect(readTime(value)).toBe(time);
  });

  it.each(['', '6', '25:00', '10:60', '13:00 pm', '24:30', 'หกโมงเย็น', '06:30-07:15', 'HH:MM'])(
    'does not guess at %s',
    (value) => {
      expect(readTime(value)).toBeUndefined();
    },
  );
});

it('reads reminders in minutes', () => {
  const read = ['10', '30 minutes before', '1 hour', '1 day', '๓๐ นาที', '0', 'none', 'soon'];
  expect(read.map(readReminder)).toEqual([10, 30, 60, 1440, 30, 0, null, undefined]);
});

describe('readRepeat', () => {
  // A Saturday.
  const read = (value: string) => readRepeat(value, '2027-01-02');

  it.each([
    ['daily', { unit: 'day', interval: 1 }],
    ['every day', { unit: 'day', interval: 1 }],
    ['every 3 days', { unit: 'day', interval: 3 }],
    ['weekly', { unit: 'week', interval: 1, weekdays: [6] }],
    ['Weekly Wed, Mon and Fri', { unit: 'week', interval: 1, weekdays: [1, 3, 5] }],
    ['every 2 weeks on mon', { unit: 'week', interval: 2, weekdays: [1] }],
    ['every saturday', { unit: 'week', interval: 1, weekdays: [6] }],
    ['weekdays', undefined],
    ['every weekday', { unit: 'week', interval: 1, weekdays: [1, 2, 3, 4, 5] }],
    ['weekly fri - mon', { unit: 'week', interval: 1, weekdays: [1, 5, 6, 7] }],
    ['monthly', { unit: 'month', interval: 1, day: 2 }],
    ['monthly on day 2', { unit: 'month', interval: 1, day: 2 }],
    ['yearly', { unit: 'year', interval: 1, month: 1, day: 2 }],
    ['none', null],
  ])('reads %s', (value, pattern) => {
    expect(read(value)).toEqual(pattern);
  });

  it.each(['monthly first mon', 'monthly 15', 'every other week', 'daily mon', 'every 0 days'])(
    'does not guess at %s',
    (value) => {
      expect(read(value)).toBeUndefined();
    },
  );
});
