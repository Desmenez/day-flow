import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { planOf } from '@/features/activities/plan';

import { dayOf, type Day } from './day-of';

export type DayProgress = { done: number; total: number };

/**
 * How much of today's plans is completed. A plan of another day isn't counted, also when it was
 * completed today. What was done without a plan is. What was skipped is neither done nor left.
 */
export function progressOf(
  left: readonly ActivitySummary[],
  finished: readonly ActivitySummary[],
  { today, timeZone }: Day,
): DayProgress {
  const isOfToday = (activity: ActivitySummary) => dayOf(activity, timeZone) === today;
  const done = finished.filter(
    (activity) =>
      activity.status === 'completed' && (planOf(activity) === null || isOfToday(activity)),
  ).length;
  return { done, total: done + left.filter(isOfToday).length };
}
