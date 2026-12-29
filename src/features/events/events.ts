import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { movePlanTo, planOf } from '@/features/activities/plan';
import { lastDateOf } from '@/features/calendar/calendar';
import { dateOf, daysBetween } from '@/utils/wall-time';

type Planned = Pick<ActivitySummary, 'plannedStart' | 'plannedEnd' | 'plannedTimeZone'>;

/** The first and last day of an event by the phone's clock, and how many days until it begins. */
export function daysOf(event: Planned, today: string, timeZone: string) {
  const saved = planOf(event);
  if (!saved) return undefined;
  const plan = movePlanTo(saved, timeZone);
  const first = dateOf(plan.start);
  return { plan, first, last: lastDateOf(plan), daysUntil: daysBetween(today, first) };
}

/** What comes after today, from a list in time order. Today's own events are in its plans. */
export const findNextEvent = <T extends Planned>(
  events: readonly T[],
  today: string,
  timeZone: string,
): T | undefined => events.find((event) => (daysOf(event, today, timeZone)?.daysUntil ?? 0) > 0);
