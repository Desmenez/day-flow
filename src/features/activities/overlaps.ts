import type { ActivitySummary, Plan } from '@/db/repositories/activity-repository';
import { shiftDate, type WallTime } from '@/utils/wall-time';

import { planMoments, planOf } from './plan';

type Moments = { start: Date; end: Date };

/** One that ends exactly when the other starts doesn't overlap it. */
export const isSameTime = (a: Moments, b: Moments): boolean => a.start < b.end && b.start < a.end;

/** Finished and skipped activities no longer take up time. */
export const takesTime = ({ status }: Pick<ActivitySummary, 'status'>): boolean =>
  status === 'planned' || status === 'in_progress';

export type Overlap = {
  /** The first one, if it repeats. */
  activity: ActivitySummary;
  /** How many of the plans it overlaps. */
  count: number;
};

/**
 * The activities planned for some of the same time as any of these plans, in time order. The
 * plans have to be in time order too, and not overlap each other.
 */
export function findOverlaps(
  plans: readonly Plan[],
  activities: readonly ActivitySummary[],
): Overlap[] {
  const others = activities
    .flatMap((activity) => {
      const plan = planOf(activity);
      return plan && takesTime(activity) ? [{ activity, moments: planMoments(plan) }] : [];
    })
    .sort((a, b) => a.moments.start.getTime() - b.moments.start.getTime());

  const found = new Map<string, { activity: ActivitySummary; plans: Set<Plan> }>();
  const own = plans.map((plan) => ({ plan, moments: planMoments(plan) }));
  // Both lists are in order of start, so plans that are over can be left behind.
  let first = 0;
  for (const { activity, moments } of others) {
    for (let plan = own[first]; plan && plan.moments.end <= moments.start; plan = own[first]) {
      first += 1;
    }
    for (const { plan, moments: ownMoments } of own.slice(first)) {
      if (!isSameTime(ownMoments, moments)) break;
      const key = activity.seriesId ?? activity.id;
      const overlap = found.get(key) ?? { activity, plans: new Set() };
      found.set(key, overlap);
      overlap.plans.add(plan);
    }
  }
  return [...found.values()].map(({ activity, plans: { size } }) => ({ activity, count: size }));
}

/**
 * Clock times to search between, to be sure of finding every activity that touches these
 * dates. One can begin the day before, and be saved in a time zone 26 hours away.
 */
export function searchRange(firstDate: string, lastDate: string): [from: WallTime, to: WallTime] {
  return [`${shiftDate(firstDate, -3)}T00:00`, `${shiftDate(lastDate, 3)}T00:00`];
}
