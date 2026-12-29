import { daysBetween, shiftDate } from './wall-time';

/** 1 is Monday and 7 is Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** How often something repeats. `interval` 2 is every second day, week, month or year. */
export type Pattern =
  | { unit: 'day'; interval: number }
  | { unit: 'week'; interval: number; weekdays: Weekday[] }
  /** Months without this day use their last one. */
  | { unit: 'month'; interval: number; day: number }
  /** `month` is 1 to 12. 29 February is the 28th in most years. */
  | { unit: 'year'; interval: number; month: number; day: number };

export type RepeatUnit = Pattern['unit'];

/** The dates a pattern gives. `startDate` is the first one, and intervals count from it. */
export type RepeatRule = { pattern: Pattern; startDate: string; endDate: string | null };

export const MAX_INTERVAL = 99;

const WEEKDAY_CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const;
/** Every month has this many days. */
export const SHORTEST_MONTH = 28;

const at = (date: string) => `${date}T00:00`;
const pad = (value: number) => String(value).padStart(2, '0');
const partsOf = (date: string) => {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return { year, month, day };
};

export const weekdayOf = (date: string): Weekday =>
  (new Date(`${date}T00:00Z`).getUTCDay() || 7) as Weekday;

const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

/** `monthIndex` counts months from the year 0. */
function dateInMonth(monthIndex: number, day: number): string {
  const year = Math.floor(monthIndex / 12);
  const month = (monthIndex % 12) + 1;
  return `${year}-${pad(month)}-${pad(Math.min(day, daysInMonth(year, month)))}`;
}

const monthIndexOf = (date: string) => {
  const { year, month } = partsOf(date);
  return year * 12 + month - 1;
};

const mondayOf = (date: string) => shiftDate(date, 1 - weekdayOf(date));

/** How many whole days, weeks, months or years `date` is after the start. */
function unitsSinceStart({ pattern, startDate }: RepeatRule, date: string): number {
  switch (pattern.unit) {
    case 'day':
      return daysBetween(at(startDate), at(date));
    case 'week':
      return daysBetween(at(mondayOf(startDate)), at(mondayOf(date))) / 7;
    case 'month':
      return monthIndexOf(date) - monthIndexOf(startDate);
    case 'year':
      return partsOf(date).year - partsOf(startDate).year;
  }
}

/** The dates in the nth day, week, month or year that counts, before checking start and end. */
function datesInPeriod({ pattern, startDate }: RepeatRule, index: number): string[] {
  const units = index * pattern.interval;
  switch (pattern.unit) {
    case 'day':
      return [shiftDate(startDate, units)];
    case 'week': {
      const monday = shiftDate(mondayOf(startDate), units * 7);
      return [...pattern.weekdays].sort((a, b) => a - b).map((day) => shiftDate(monday, day - 1));
    }
    case 'month':
      return [dateInMonth(monthIndexOf(startDate) + units, pattern.day)];
    case 'year':
      return [dateInMonth((partsOf(startDate).year + units) * 12 + pattern.month - 1, pattern.day)];
  }
}

const isInRange = ({ startDate, endDate }: RepeatRule, date: string) =>
  date >= startDate && (endDate === null || date <= endDate);

/** The first date on or after `from`. */
export function nextDate(rule: RepeatRule, from: string): string | undefined {
  const units = unitsSinceStart(rule, from);
  let index = Math.max(0, Math.floor(units / rule.pattern.interval));
  // Each period has a date, so this ends after a few steps.
  for (;;) {
    const dates = datesInPeriod(rule, index);
    const found = dates.find((date) => date >= from && date >= rule.startDate);
    if (found) return isInRange(rule, found) ? found : undefined;
    index += 1;
  }
}

/** The last date on or before `to`. */
export function lastDate(rule: RepeatRule, to: string): string | undefined {
  const latest = rule.endDate !== null && rule.endDate < to ? rule.endDate : to;
  let index = Math.floor(unitsSinceStart(rule, latest) / rule.pattern.interval);
  for (; index >= 0; index -= 1) {
    const found = datesInPeriod(rule, index)
      .reverse()
      .find((date) => date <= latest && date >= rule.startDate);
    if (found) return found;
  }
  return undefined;
}

/** Every date from `from` to `to`, both included. */
export function datesBetween(rule: RepeatRule, from: string, to: string): string[] {
  const dates: string[] = [];
  let date = nextDate(rule, from);
  while (date !== undefined && date <= to) {
    dates.push(date);
    date = nextDate(rule, shiftDate(date, 1));
  }
  return dates;
}

export const isRepeatDate = (rule: RepeatRule, date: string): boolean =>
  nextDate(rule, date) === date;

/** The first date that fits, from which the intervals are then counted. */
export function firstDate(pattern: Pattern, from: string): string {
  const everyTime: RepeatRule = {
    pattern: { ...pattern, interval: 1 },
    startDate: from,
    endDate: null,
  };
  return nextDate(everyTime, from) ?? from;
}

/** The usual pattern of this kind for something on this date. */
export function patternFor(unit: RepeatUnit, date: string, interval = 1): Pattern {
  const { month, day } = partsOf(date);
  switch (unit) {
    case 'day':
      return { unit, interval };
    case 'week':
      return { unit, interval, weekdays: [weekdayOf(date)] };
    case 'month':
      return { unit, interval, day };
    case 'year':
      return { unit, interval, month, day };
  }
}

/** A pattern after its first date was moved. Several chosen weekdays stay as they are. */
export function movePattern(pattern: Pattern, date: string): Pattern {
  if (pattern.unit === 'week' && pattern.weekdays.length > 1) return pattern;
  return patternFor(pattern.unit, date, pattern.interval);
}

/** The last matching day of the month, for a day that not every month has. */
const monthDays = (day: number) => {
  if (day <= SHORTEST_MONTH) return `BYMONTHDAY=${day}`;
  const days = Array.from({ length: day - SHORTEST_MONTH + 1 }, (_, i) => SHORTEST_MONTH + i);
  return `BYMONTHDAY=${days.join(',')};BYSETPOS=-1`;
};

/** The pattern as an RFC 5545 rule, such as "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE". */
export function toRRule(pattern: Pattern): string {
  const interval = pattern.interval === 1 ? [] : [`INTERVAL=${pattern.interval}`];
  switch (pattern.unit) {
    case 'day':
      return ['FREQ=DAILY', ...interval].join(';');
    case 'week': {
      const days = WEEKDAY_CODES.filter((_, i) => pattern.weekdays.includes((i + 1) as Weekday));
      // Without a weekday there is no next date to find.
      if (days.length === 0) throw new Error('A weekly pattern needs a weekday');
      return ['FREQ=WEEKLY', ...interval, `BYDAY=${days.join(',')}`].join(';');
    }
    case 'month':
      return ['FREQ=MONTHLY', ...interval, monthDays(pattern.day)].join(';');
    case 'year':
      return [
        'FREQ=YEARLY',
        ...interval,
        `BYMONTH=${pattern.month}`,
        // Only February changes length.
        pattern.month === 2 ? monthDays(pattern.day) : `BYMONTHDAY=${pattern.day}`,
      ].join(';');
  }
}

/** Reads a rule written by `toRRule`. Other rules are refused, not guessed at. */
export function fromRRule(rule: string): Pattern {
  const values = new Map(rule.split(';').map((part) => part.split('=') as [string, string]));
  const interval = Number(values.get('INTERVAL') ?? 1);
  const day = Number(values.get('BYMONTHDAY')?.split(',').at(-1));
  const month = Number(values.get('BYMONTH'));
  const weekdays = (values.get('BYDAY')?.split(',') ?? []).map(
    (code) => (WEEKDAY_CODES.findIndex((known) => known === code) + 1) as Weekday,
  );
  const patterns: Record<string, Pattern> = {
    DAILY: { unit: 'day', interval },
    WEEKLY: { unit: 'week', interval, weekdays },
    MONTHLY: { unit: 'month', interval, day },
    YEARLY: { unit: 'year', interval, month, day },
  };
  const pattern = patterns[values.get('FREQ') ?? ''];
  if (!pattern || !(interval >= 1) || toRRule(pattern) !== rule) {
    throw new Error(`Unknown repeat rule: ${rule}`);
  }
  return pattern;
}
