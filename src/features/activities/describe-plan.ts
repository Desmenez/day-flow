import type { Plan } from '@/db/repositories/activity-repository';
import type { Language } from '@/i18n/translate';
import type { Translate } from '@/i18n/use-i18n';
import { formatDay } from '@/utils/format-date';
import { formatDuration } from '@/utils/format-duration';
import { dateOf, daysBetween, timeOf, toWallTime } from '@/utils/wall-time';

import { isLong, movePlanTo, planMoments, planState, type PlanState } from './plan';

export type DescribeOptions = {
  now: Date;
  timeZone: string;
  language: Language;
  t: Translate;
  /** Leaves out "(+1 day)", where the end is said in another way. */
  hidesNextDay?: boolean;
};

export type PlanDescription = {
  state: PlanState;
  /** For example "Today", "Tomorrow" or "Fri 1 Jan 2027". */
  day: string;
  /** For example "18:00–19:00", "23:00–01:00 (+1 day)" or "08:00 – Fri 1 Jan, 18:00". */
  time: string;
};

/** For example "Today", "Tomorrow" or "Fri 1 Jan 2027". */
export function describeDay(date: string, { now, timeZone, language, t }: DescribeOptions): string {
  const today = toWallTime(now, timeZone);
  const days = daysBetween(today, date);
  if (days === 0) return t('plan.today');
  if (days === 1) return t('plan.tomorrow');
  if (days === -1) return t('plan.yesterday');
  return formatDay(date, dateOf(today), language);
}

/** A start and end by the clock, without the date of the start. */
export function describeTimes(
  { start, end }: Pick<Plan, 'start' | 'end'>,
  { now, timeZone, language, t, hidesNextDay = false }: DescribeOptions,
): string {
  if (isLong({ start, end })) {
    const lastDay = formatDay(dateOf(end), dateOf(toWallTime(now, timeZone)), language);
    return `${timeOf(start)} – ${lastDay}, ${timeOf(end)}`;
  }
  const range = `${timeOf(start)}–${timeOf(end)}`;
  return daysBetween(start, end) > 0 && !hidesNextDay ? `${range} (${t('plan.nextDay')})` : range;
}

const DAY_MINUTES = 24 * 60;

/** For example "45 min", "1 day" or "2 days 10 h". */
export function describeLength(minutes: number, t: Translate): string {
  const days = Math.floor(minutes / DAY_MINUTES);
  if (days === 0) return formatDuration(minutes, t);
  const rest = minutes % DAY_MINUTES;
  const wholeDays = days === 1 ? t('duration.day') : t('duration.days', { days });
  return rest === 0 ? wholeDays : `${wholeDays} ${formatDuration(rest, t)}`;
}

/** Uses the phone's time zone, and adds the original time if that was different. */
export function describePlan(plan: Plan, options: DescribeOptions): PlanDescription {
  const { now, timeZone, t } = options;
  const local = movePlanTo(plan, timeZone);
  const time = describeTimes(local, options);
  const elsewhere = t('plan.elsewhere', {
    time: timeOf(plan.start),
    place: placeOf(plan.timeZone),
  });
  return {
    state: planState(planMoments(plan), now),
    day: describeDay(dateOf(local.start), options),
    time: local.start === plan.start ? time : `${time} · ${elsewhere}`,
  };
}

/** "America/New_York" as "New York". */
export const placeOf = (timeZone: string) =>
  (timeZone.split('/').at(-1) ?? timeZone).replace(/_/g, ' ');
