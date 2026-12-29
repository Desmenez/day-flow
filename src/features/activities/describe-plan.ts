import type { Plan } from '@/db/repositories/activity-repository';
import type { Language } from '@/i18n/translate';
import type { Translate } from '@/i18n/use-i18n';
import { formatDay } from '@/utils/format-date';
import { dateOf, daysBetween, timeOf, toWallTime } from '@/utils/wall-time';

import { movePlanTo, planMoments, planState, type PlanState } from './plan';

export type DescribeOptions = { now: Date; timeZone: string; language: Language; t: Translate };

export type PlanDescription = {
  state: PlanState;
  /** For example "Today", "Tomorrow" or "Fri 1 Jan 2027". */
  day: string;
  /** For example "18:00–19:00" or "23:00–01:00 (+1 day)". */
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

/** Uses the phone's time zone, and adds the original time if that was different. */
export function describePlan(plan: Plan, options: DescribeOptions): PlanDescription {
  const { now, timeZone, t } = options;
  const local = movePlanTo(plan, timeZone);
  const range = `${timeOf(local.start)}–${timeOf(local.end)}`;
  const time = daysBetween(local.start, local.end) > 0 ? `${range} (${t('plan.nextDay')})` : range;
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
