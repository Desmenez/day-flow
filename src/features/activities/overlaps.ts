import type { ActivitySummary, Plan } from '@/db/repositories/activity-repository';
import { shiftDate, type WallTime } from '@/utils/wall-time';

import { planMoments, planOf } from './plan';

type Moments = { start: Date; end: Date };

/** One that ends exactly when the other starts doesn't overlap it. */
export const isSameTime = (a: Moments, b: Moments): boolean => a.start < b.end && b.start < a.end;

/** Finished and skipped activities no longer take up time. */
export const takesTime = ({ status }: Pick<ActivitySummary, 'status'>): boolean =>
  status === 'planned' || status === 'in_progress';

/** The activities planned for some of the same time. */
export function findOverlaps<T extends ActivitySummary>(plan: Plan, activities: readonly T[]): T[] {
  const moments = planMoments(plan);
  return activities.filter((activity) => {
    const other = planOf(activity);
    return other !== null && takesTime(activity) && isSameTime(moments, planMoments(other));
  });
}

/**
 * Clock times to search between, to be sure of finding every activity that touches these
 * dates. One can begin the day before, and be saved in a time zone 26 hours away.
 */
export function searchRange(firstDate: string, lastDate: string): [from: WallTime, to: WallTime] {
  return [`${shiftDate(firstDate, -3)}T00:00`, `${shiftDate(lastDate, 3)}T00:00`];
}
