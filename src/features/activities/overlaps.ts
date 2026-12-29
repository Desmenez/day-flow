import type { ActivitySummary, Plan } from '@/db/repositories/activity-repository';
import type { Repeat } from '@/db/repositories/occurrences';
import { datesBetween } from '@/utils/recurrence';
import { dateOf, shiftDate, type WallTime } from '@/utils/wall-time';

import { isLong, planMoments, planOf, setDate } from './plan';

export type Moments = { start: Date; end: Date };

/** One that ends exactly when the other starts doesn't overlap it. */
export const isSameTime = (a: Moments, b: Moments): boolean => a.start < b.end && b.start < a.end;

/** Finished and skipped activities no longer take up time. */
export const takesTime = ({ status }: Pick<ActivitySummary, 'status'>): boolean =>
  status === 'planned' || status === 'in_progress';

/** What has to be known about something to see what it overlaps. */
export type Overlapping = Pick<
  ActivitySummary,
  'id' | 'seriesId' | 'status' | 'plannedStart' | 'plannedEnd' | 'plannedTimeZone'
>;

export type Overlap<Other extends Overlapping = ActivitySummary> = {
  /** The first one, if it repeats. */
  activity: Other;
  /** How many of the plans it overlaps. */
  count: number;
};

/**
 * The activities planned for some of the same time as any of these plans, in time order. The
 * plans have to be in time order too, and not overlap each other. A long plan only overlaps other
 * long ones: a trip has plans of its own.
 */
export function findOverlaps<Other extends Overlapping>(
  plans: readonly Plan[],
  activities: readonly Other[],
): Overlap<Other>[] {
  const isForLong = plans.some(isLong);
  const others = activities
    .flatMap((activity) => {
      const plan = planOf(activity);
      return plan && takesTime(activity) && isLong(plan) === isForLong
        ? [{ activity, moments: planMoments(plan) }]
        : [];
    })
    .sort((a, b) => a.moments.start.getTime() - b.moments.start.getTime());

  const found = new Map<string, { activity: Other; plans: Set<Plan> }>();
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

/** How many days of a repeat are checked. */
const CHECKED_DAYS = 90;

/** The dates to check for overlaps. `plan` is the first time, if it repeats. */
export function checkedDates(plan: Plan, repeat: Repeat | null): [first: string, last: string] {
  const first = dateOf(plan.start);
  return [first, repeat ? shiftDate(first, CHECKED_DAYS) : dateOf(plan.end)];
}

/** Each time on those dates. */
export function checkedPlans(plan: Plan, repeat: Repeat | null): Plan[] {
  if (!repeat) return [plan];
  const [first, last] = checkedDates(plan, repeat);
  return datesBetween({ ...repeat, startDate: first }, first, last).map((date) =>
    setDate(plan, date),
  );
}

/**
 * Clock times to search between, to be sure of finding every activity that touches these
 * dates. One can begin the day before, and be saved in a time zone 26 hours away.
 */
export function searchRange(firstDate: string, lastDate: string): [from: WallTime, to: WallTime] {
  return [`${shiftDate(firstDate, -3)}T00:00`, `${shiftDate(lastDate, 3)}T00:00`];
}
