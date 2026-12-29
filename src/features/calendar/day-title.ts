import type { DescribeOptions } from '@/features/activities/describe-plan';
import { describeDay } from '@/features/activities/describe-plan';
import { formatDay, formatLongDay } from '@/utils/format-date';
import { dateOf, daysBetween, toWallTime } from '@/utils/wall-time';

export type DayTitle = {
  /** For example "Today" and "Tuesday 29 December", or "Thursday" and "31 December · in 2 days". */
  title: string;
  subtitle: string;
  /** The same on one line, for example "Today" and "Tue 29 Dec". */
  short: string;
  shortDetail: string;
};

/** The names of a day at the top of its page. */
export function titleOf(date: string, options: DescribeOptions): DayTitle {
  const { now, timeZone, language, t } = options;
  const today = dateOf(toWallTime(now, timeZone));
  const days = daysBetween(today, date);
  const { weekday, day, full } = formatLongDay(date, today, language);
  const shortDay = formatDay(date, today, language);
  if (Math.abs(days) <= 1) {
    const title = describeDay(date, options);
    return { title, subtitle: full, short: title, shortDetail: shortDay };
  }
  const distance =
    days > 0 ? t('today.inDays', { count: days }) : t('today.daysAgo', { count: -days });
  return {
    title: weekday,
    subtitle: `${day} · ${distance}`,
    short: shortDay,
    shortDetail: distance,
  };
}
