import {
  MAX_INTERVAL,
  patternFor,
  weekdayOf,
  type Pattern,
  type Weekday,
} from '@/utils/recurrence';
import { addMinutes } from '@/utils/wall-time';

/**
 * Reads the values an AI assistant wrote. It should use one form, but dates are often written
 * the Thai way. Anything that could mean two things is left for the user.
 */

const THAI_ZERO = 0x0e50;
/** "๓๐" as "30". */
export const toLatinDigits = (text: string): string =>
  text.replace(/[๐-๙]/g, (digit) => String(digit.charCodeAt(0) - THAI_ZERO));

/** Full and short names of each month. Dots and spaces are ignored. */
const MONTHS = [
  ['january', 'jan', 'มกราคม', 'มค'],
  ['february', 'feb', 'กุมภาพันธ์', 'กพ'],
  ['march', 'mar', 'มีนาคม', 'มีค'],
  ['april', 'apr', 'เมษายน', 'เมย'],
  ['may', 'พฤษภาคม', 'พค'],
  ['june', 'jun', 'มิถุนายน', 'มิย'],
  ['july', 'jul', 'กรกฎาคม', 'กค'],
  ['august', 'aug', 'สิงหาคม', 'สค'],
  ['september', 'sept', 'sep', 'กันยายน', 'กย'],
  ['october', 'oct', 'ตุลาคม', 'ตค'],
  ['november', 'nov', 'พฤศจิกายน', 'พย'],
  ['december', 'dec', 'ธันวาคม', 'ธค'],
];
const WEEKDAYS = [
  /\bmon(day)?\b|จันทร์/i,
  /\btue(s|sday)?\b|อังคาร/i,
  /\bwed(nesday)?\b|พุธ/i,
  /\bthu(r|rs|rsday)?\b|พฤหัส/i,
  /\bfri(day)?\b|ศุกร์/i,
  /\bsat(urday)?\b|เสาร์/i,
  /\bsun(day)?\b|อาทิตย์/i,
];

const monthOf = (name: string) =>
  MONTHS.findIndex((names) => names.includes(name.replace(/[.\s]/g, '').toLowerCase())) + 1;

/** The Buddhist Era is 543 years ahead. No plan is for the year 2500 of the other one. */
const toGregorian = (year: number) => (year >= 2500 && year < 2700 ? year - 543 : year);

function toDate(year: number, month: number, day: number): string | undefined {
  const pad = (value: number, length: number) => String(value).padStart(length, '0');
  const date = `${pad(toGregorian(year), 4)}-${pad(month, 2)}-${pad(day, 2)}`;
  try {
    // 30 February would come back as another day.
    const midnight = `${date}T00:00`;
    return date >= '2000-01-01' && addMinutes(midnight, 0) === midnight ? date : undefined;
  } catch {
    return undefined;
  }
}

/**
 * For example "2026-12-30 Wed", "2569-12-30" or "พุธ 30 ธ.ค. 2569". Not "05/01/2027", which can
 * be in May or in January. `weekday` is the one written beside it.
 */
export function readDate(value: string, today: string): { date?: string; weekday?: Weekday } {
  const text = toLatinDigits(value);
  const index = WEEKDAYS.findIndex((name) => name.test(text));
  return {
    date: findDate(text, today),
    ...(index === -1 ? {} : { weekday: (index + 1) as Weekday }),
  };
}

function findDate(text: string, today: string): string | undefined {
  const iso = /(?<!\d)(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/.exec(text);
  if (iso) return toDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  // A short Thai name has a dot in it, such as "ธ.ค.".
  const name = '([a-z]{3,9}\\.?|[ก-๎]{1,3}\\.\\s?[ก-๎]{1,2}\\.?|[ก-๎]{5,})';
  const dayFirst = new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?\\s*${name}(.*)$`, 'i').exec(text);
  const monthFirst = new RegExp(`${name}\\s*(\\d{1,2})(?:st|nd|rd|th)?(?!\\d)(.*)$`, 'i').exec(
    text,
  );
  const found = [
    dayFirst && { day: dayFirst[1], month: monthOf(dayFirst[2] ?? ''), rest: dayFirst[3] },
    monthFirst && { day: monthFirst[2], month: monthOf(monthFirst[1] ?? ''), rest: monthFirst[3] },
  ].find((match) => match && match.month > 0);
  if (!found) return undefined;

  const { month, rest = '' } = found;
  const day = Number(found.day);
  const year = /\d+/.exec(rest)?.[0];
  if (year !== undefined) {
    // "69" can be 2569 or 2069.
    return year.length === 4 ? toDate(Number(year), month, day) : undefined;
  }
  // Without a year, the next one from today.
  const thisYear = Number(today.slice(0, 4));
  return [thisYear, thisYear + 1]
    .map((candidate) => toDate(candidate, month, day))
    .find((date) => date !== undefined && date >= today);
}

/** For example "06:30", "18.30 น." or "6:30 pm", as "HH:MM". "24:00" is midnight. */
export function readTime(value: string): string | undefined {
  const match = /^(\d{1,2})[:.](\d{2})(?::00)?\s*(am|pm|a\.m\.|p\.m\.|น\.?)?$/i.exec(
    toLatinDigits(value).trim(),
  );
  if (!match) return undefined;
  const half = match[3]?.[0]?.toLowerCase();
  const minutes = Number(match[2]);
  let hours = Number(match[1]);
  if (half === 'a' || half === 'p') {
    if (hours < 1 || hours > 12) return undefined;
    hours = (hours % 12) + (half === 'p' ? 12 : 0);
  }
  if (hours === 24 && minutes === 0) hours = 0;
  if (hours > 23 || minutes > 59) return undefined;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

const NONE = /^(none|no|never|off|once|-|ไม่|ไม่มี)?$/i;

/** Minutes before the start, or null for no reminder. Nothing if it can't be read. */
export function readReminder(value: string): number | null | undefined {
  const text = toLatinDigits(value).trim();
  if (NONE.test(text)) return null;
  const match =
    /^(\d{1,5})\s*(?:(m|mins?|minutes?|นาที)|(h|hours?|ชั่วโมง|ชม\.?)|(d|days?|วัน))?$/i.exec(
      text.replace(/\s*before$/i, ''),
    );
  if (!match) return undefined;
  return Number(match[1]) * (match[3] ? 60 : match[4] ? 24 * 60 : 1);
}

const UNITS: Record<string, Pattern['unit']> = {
  daily: 'day',
  weekly: 'week',
  monthly: 'month',
  yearly: 'year',
  annually: 'year',
};

/**
 * For example "daily", "weekly mon,wed" or "every 2 weeks mon", for something on `date`. Null is
 * no repeat. Nothing if it has anything Dayflow can't do, such as "monthly first mon".
 */
export function readRepeat(value: string, date: string): Pattern | null | undefined {
  let text = value.trim().toLowerCase();
  if (NONE.test(text)) return null;
  let interval = 1;
  let unit: Pattern['unit'] | undefined;
  const every = /^every\s+(?:(\d{1,2})\s+)?(day|week|month|year)s?\b/.exec(text);
  const word = /^(daily|weekly|monthly|yearly|annually)\b/.exec(text);
  if (every) {
    interval = Number(every[1] ?? 1);
    unit = every[2] as Pattern['unit'];
  } else if (word) unit = UNITS[word[1] ?? ''];
  else if (/^every\s/.test(text)) unit = 'week';
  if (!unit || interval < 1 || interval > MAX_INTERVAL) return undefined;

  text = text
    .slice((every ?? word)?.[0].length ?? 'every'.length)
    .replace(/\bweekdays?\b/g, 'mon-fri')
    .replace(/\band\b|\bon\b|[,&:()]/g, ' ')
    .trim();
  if (unit !== 'week') {
    // The day comes from the date. Saying it again is fine if it is the same one.
    const isSameDay = unit === 'month' && Number(/^(?:day\s+)?(\d{1,2})$/.exec(text)?.[1]);
    if (text && isSameDay !== Number(date.slice(8))) return undefined;
    return patternFor(unit, date, interval);
  }
  if (!text) return every || word ? patternFor('week', date, interval) : undefined;
  const weekdays = new Set<Weekday>();
  for (const part of text.replace(/\s*[-–]\s*/g, '-').split(/\s+/)) {
    const [from, to = from, ...others] = part.split('-').map(readWeekday);
    if (!from || !to || others.length > 0) return undefined;
    for (let day = from; ; day = ((day % 7) + 1) as Weekday) {
      weekdays.add(day);
      if (day === to) break;
    }
  }
  return { unit, interval, weekdays: [...weekdays].sort((a, b) => a - b) };
}

const readWeekday = (name: string): Weekday | undefined => {
  const index = WEEKDAYS.findIndex((pattern) => pattern.exec(name)?.[0] === name);
  return index === -1 ? undefined : ((index + 1) as Weekday);
};

/** Whether the weekday an assistant wrote is another one than the date has. */
export const isOtherWeekday = (date: string, weekday: Weekday | undefined): boolean =>
  weekday !== undefined && weekdayOf(date) !== weekday;
