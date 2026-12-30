import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { isLong, movePlanTo, planOf, type Day } from '@/features/activities/plan';
import { dateOf, toWallTime } from '@/utils/wall-time';

export type { Day };

/**
 * The day an activity belongs to: when its plan starts, or when a trip ends. Without a plan, it is
 * the day it was started. One that passes midnight belongs to the evening before.
 */
export function dayOf(activity: ActivitySummary, timeZone: string): string | undefined {
  const plan = planOf(activity);
  if (plan) {
    const { start, end } = movePlanTo(plan, timeZone);
    return dateOf(isLong(plan) ? end : start);
  }
  return activity.startedAt ? dateOf(toWallTime(activity.startedAt, timeZone)) : undefined;
}
