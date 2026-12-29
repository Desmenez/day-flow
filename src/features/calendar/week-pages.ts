import type { CalendarItem } from './calendar';
import { daysBetween, shiftDate } from '@/utils/wall-time';

/** The strip has a page for each week: a year back and five years ahead. */
const WEEKS_BACK = 53;
const WEEKS_AHEAD = 5 * 53;
export const WEEK_PAGES = Array.from({ length: WEEKS_BACK + 1 + WEEKS_AHEAD }, (_, page) => page);

/** The dates on a page. `start` is the first date of the week in the middle of them all. */
export function datesOnPage(page: number, start: string): string[] {
  const first = shiftDate(start, (page - WEEKS_BACK) * 7);
  return Array.from({ length: 7 }, (_, day) => shiftDate(first, day));
}

/** The page with this date, or the nearest one. */
export function pageOf(date: string, start: string): number {
  const page = WEEKS_BACK + Math.floor(daysBetween(start, date) / 7);
  return Math.min(Math.max(page, 0), WEEK_PAGES.length - 1);
}

export type DayMark = {
  /** Not completed yet. Skipped ones don't count. */
  left: number;
  /** Something was planned, and all of it is completed. */
  isDone: boolean;
};

/**
 * What the strip shows below a date. A trip only counts on a day without other activities.
 * Otherwise none of its days could be done before its end.
 */
export function markOf(items: readonly CalendarItem[]): DayMark {
  const notSkipped = items.filter(({ activity }) => activity.status !== 'skipped');
  const short = notSkipped.filter((item) => !item.isLong);
  const counted = short.length > 0 ? short : notSkipped;
  const left = counted.filter(({ activity }) => activity.status !== 'completed').length;
  return { left, isDone: counted.length > 0 && left === 0 };
}
