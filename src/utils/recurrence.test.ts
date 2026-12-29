import {
  datesBetween,
  firstDate,
  fromRRule,
  isRepeatDate,
  lastDate,
  movePattern,
  nextDate,
  patternFor,
  toRRule,
  weekdayOf,
  type Pattern,
  type RepeatRule,
} from './recurrence';
import { shiftDate } from './wall-time';

const rule = (pattern: Pattern, startDate: string, endDate: string | null = null): RepeatRule => ({
  pattern,
  startDate,
  endDate,
});

it('counts weekdays from Monday', () => {
  expect(['2026-12-28', '2027-01-02', '2027-01-03'].map(weekdayOf)).toEqual([1, 6, 7]);
});

describe('the dates of a pattern', () => {
  it.each<[string, RepeatRule, string, string[]]>([
    [
      'every day, over New Year',
      rule({ unit: 'day', interval: 1 }, '2026-12-30'),
      '2027-01-02',
      ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'],
    ],
    [
      'every third day',
      rule({ unit: 'day', interval: 3 }, '2027-02-25'),
      '2027-03-07',
      ['2027-02-25', '2027-02-28', '2027-03-03', '2027-03-06'],
    ],
    [
      'chosen weekdays, starting in the middle of a week',
      rule({ unit: 'week', interval: 1, weekdays: [5, 1, 3] }, '2026-12-30'),
      '2027-01-08',
      ['2026-12-30', '2027-01-01', '2027-01-04', '2027-01-06', '2027-01-08'],
    ],
    [
      'every second week, counted in whole weeks from Monday',
      rule({ unit: 'week', interval: 2, weekdays: [1, 7] }, '2027-01-03'),
      '2027-02-01',
      ['2027-01-03', '2027-01-11', '2027-01-17', '2027-01-25', '2027-01-31'],
    ],
    [
      'the 31st, or the last day of a shorter month',
      rule({ unit: 'month', interval: 1, day: 31 }, '2027-01-31'),
      '2027-05-31',
      ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31'],
    ],
    [
      'the 30th in a leap year',
      rule({ unit: 'month', interval: 1, day: 30 }, '2028-01-30'),
      '2028-03-30',
      ['2028-01-30', '2028-02-29', '2028-03-30'],
    ],
    [
      'the 31st, starting from a shorter month',
      rule({ unit: 'month', interval: 1, day: 31 }, '2027-02-28'),
      '2027-03-31',
      ['2027-02-28', '2027-03-31'],
    ],
    [
      'every third month, over New Year',
      rule({ unit: 'month', interval: 3, day: 15 }, '2026-11-15'),
      '2027-08-15',
      ['2026-11-15', '2027-02-15', '2027-05-15', '2027-08-15'],
    ],
    [
      '29 February',
      rule({ unit: 'year', interval: 1, month: 2, day: 29 }, '2028-02-29'),
      '2032-12-31',
      ['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29'],
    ],
    [
      'every second year',
      rule({ unit: 'year', interval: 2, month: 12, day: 31 }, '2026-12-31'),
      '2031-01-01',
      ['2026-12-31', '2028-12-31', '2030-12-31'],
    ],
  ])('%s', (_name, given, to, expected) => {
    expect(datesBetween(given, '2000-01-01', to)).toEqual(expected);
  });

  it('include the end date and nothing after it', () => {
    const given = rule({ unit: 'day', interval: 2 }, '2027-01-01', '2027-01-05');
    expect(datesBetween(given, '2027-01-02', '2028-01-01')).toEqual(['2027-01-03', '2027-01-05']);
    expect(nextDate(given, '2027-01-06')).toBeUndefined();
    expect(lastDate(given, '2028-01-01')).toBe('2027-01-05');
  });
});

const patterns: Pattern[] = [
  { unit: 'day', interval: 1 },
  { unit: 'day', interval: 5 },
  { unit: 'week', interval: 1, weekdays: [2] },
  { unit: 'week', interval: 3, weekdays: [1, 4, 7] },
  { unit: 'month', interval: 1, day: 5 },
  { unit: 'month', interval: 1, day: 29 },
  { unit: 'month', interval: 2, day: 31 },
  { unit: 'year', interval: 1, month: 2, day: 29 },
  { unit: 'year', interval: 1, month: 7, day: 31 },
];

describe.each(patterns.map((pattern) => [toRRule(pattern), pattern] as const))(
  '%s',
  (text, pattern) => {
    it('is read back the same', () => {
      expect(fromRRule(text)).toEqual(pattern);
    });

    it('gives the same dates in every way of asking', () => {
      const start = firstDate(pattern, '2027-01-30');
      const given = rule(pattern, start);
      const all = datesBetween(given, start, '2028-12-31');
      expect(all[0]).toBe(start);
      expect(new Set(all).size).toBe(all.length);
      for (let day = shiftDate(start, -3); day <= '2028-12-31'; day = shiftDate(day, 1)) {
        expect(isRepeatDate(given, day)).toBe(all.includes(day));
        expect(lastDate(given, day)).toBe(all.filter((date) => date <= day).at(-1));
      }
    });

    it('keeps its dates when it continues from a later one', () => {
      const start = firstDate(pattern, '2027-01-30');
      const all = datesBetween(rule(pattern, start), start, '2031-12-31');
      for (const index of [1, 2, 3]) {
        const later = all[index] ?? '';
        expect(firstDate(pattern, later)).toBe(later);
        expect(datesBetween(rule(pattern, later), later, '2031-12-31')).toEqual(all.slice(index));
      }
    });
  },
);

it('starts on the first date that fits, whatever the interval', () => {
  expect(firstDate({ unit: 'week', interval: 2, weekdays: [2] }, '2026-12-30')).toBe('2027-01-05');
  expect(firstDate({ unit: 'month', interval: 6, day: 5 }, '2026-12-30')).toBe('2027-01-05');
  expect(firstDate({ unit: 'year', interval: 9, month: 2, day: 29 }, '2027-02-01')).toBe(
    '2027-02-28',
  );
});

it('follows a moved date, unless several weekdays were chosen', () => {
  expect(movePattern(patternFor('week', '2026-12-28', 2), '2026-12-31')).toEqual({
    unit: 'week',
    interval: 2,
    weekdays: [4],
  });
  const chosen: Pattern = { unit: 'week', interval: 1, weekdays: [1, 3] };
  expect(movePattern(chosen, '2026-12-31')).toBe(chosen);
  expect(movePattern(patternFor('month', '2026-12-28'), '2027-01-31')).toMatchObject({ day: 31 });
});

it('writes standard rules and refuses ones it does not know', () => {
  expect(patterns.map(toRRule)).toEqual([
    'FREQ=DAILY',
    'FREQ=DAILY;INTERVAL=5',
    'FREQ=WEEKLY;BYDAY=TU',
    'FREQ=WEEKLY;INTERVAL=3;BYDAY=MO,TH,SU',
    'FREQ=MONTHLY;BYMONTHDAY=5',
    'FREQ=MONTHLY;BYMONTHDAY=28,29;BYSETPOS=-1',
    'FREQ=MONTHLY;INTERVAL=2;BYMONTHDAY=28,29,30,31;BYSETPOS=-1',
    'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=28,29;BYSETPOS=-1',
    'FREQ=YEARLY;BYMONTH=7;BYMONTHDAY=31',
  ]);
  for (const other of ['', 'FREQ=HOURLY', 'FREQ=DAILY;COUNT=3', 'FREQ=MONTHLY;BYDAY=1MO']) {
    expect(() => fromRRule(other)).toThrow('Unknown repeat rule');
  }
  expect(() => fromRRule('FREQ=WEEKLY;BYDAY=XX')).toThrow('needs a weekday');
});
