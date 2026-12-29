/**
 * A local date and time as shown on a clock, without a time zone: "2026-12-29T18:00".
 * Text in this form sorts in time order.
 */
export type WallTime = string;

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

// Creating a formatter takes a few milliseconds on a phone, so each is kept.
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone,
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

export function toWallTime(instant: Date, timeZone: string): WallTime {
  const parts = new Map(
    formatterFor(timeZone)
      .formatToParts(instant)
      .map(({ type, value }) => [type, value]),
  );
  const [year, month, day, hour, minute] = (
    ['year', 'month', 'day', 'hour', 'minute'] as const
  ).map((type) => parts.get(type));
  return `${year}-${month}-${day}T${hour}:${minute}`;
}

/** Whether this is a time zone that the phone knows. */
export function isTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || !value) return false;
  try {
    toWallTime(new Date(0), value);
    return true;
  } catch {
    return false;
  }
}

/** Reads a wall time as if it were UTC, which makes it easy to add and compare. */
const asUtc = (wall: WallTime) => Date.parse(`${wall}:00Z`);
const fromUtc = (time: number): WallTime => new Date(time).toISOString().slice(0, 16);

/**
 * The moment a clock in the given time zone shows this time.
 *
 * When clocks go back, a time can happen twice, and this is the first. When they
 * go forward, a time can be skipped, and this is the same time after the change,
 * for example 03:30 instead of 02:30.
 */
export function toInstant(wall: WallTime, timeZone: string): Date {
  const key = `${wall} ${timeZone}`;
  let time = instants.get(key);
  if (time === undefined) {
    if (instants.size >= MAX_INSTANTS) instants.clear();
    time = findInstant(wall, timeZone);
    instants.set(key, time);
  }
  return new Date(time);
}

// Formatting is slow, and a month with repeats needs the same few hundred moments every time.
const instants = new Map<string, number>();
const MAX_INSTANTS = 5000;

function findInstant(wall: WallTime, timeZone: string): number {
  const local = asUtc(wall);
  const offsetAt = (time: number) => asUtc(toWallTime(new Date(time), timeZone)) - time;
  const before = offsetAt(local - DAY_MS);
  const after = offsetAt(local + DAY_MS);

  const match = [before, after]
    .map((offset) => ({ offset, time: local - offset }))
    .filter(({ offset, time }) => offsetAt(time) === offset)
    .sort((a, b) => a.time - b.time)[0];
  return match?.time ?? local - before;
}

export const addMinutes = (wall: WallTime, minutes: number): WallTime =>
  fromUtc(asUtc(wall) + minutes * MINUTE_MS);

export const addDays = (wall: WallTime, days: number): WallTime => addMinutes(wall, days * 24 * 60);

/** Moves a date such as "2026-12-29" by whole days. */
export const shiftDate = (date: string, days: number): string =>
  dateOf(addDays(`${date}T00:00`, days));

/** By the clock, ignoring daylight saving. */
export const minutesBetween = (from: WallTime, to: WallTime): number =>
  (asUtc(to) - asUtc(from)) / MINUTE_MS;

/** For example "2026-12-29". */
export const dateOf = (wall: WallTime): string => wall.slice(0, 10);

/** For example "18:00". */
export const timeOf = (wall: WallTime): string => wall.slice(11);

export const withDate = (wall: WallTime, date: string): WallTime => `${date}T${timeOf(wall)}`;

/** Whole days between the dates of two wall times. 1 if `to` is the day after `from`. */
export const daysBetween = (from: WallTime, to: WallTime): number =>
  minutesBetween(`${dateOf(from)}T00:00`, `${dateOf(to)}T00:00`) / (24 * 60);
