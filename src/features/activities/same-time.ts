import type { ActivitySummary } from '@/db/repositories/activity-repository';

import { isSameTime, takesTime, type Moments } from './overlaps';
import { isLong, planMoments, planOf } from './plan';

/** An activity with the exact moments of its plan. */
export type Timed = { activity: ActivitySummary; moments: Moments };

/** Those that are planned, in the same order. */
export const withMoments = (activities: readonly ActivitySummary[]): Timed[] =>
  activities.flatMap((activity) => {
    const plan = planOf(activity);
    return plan ? [{ activity, moments: planMoments(plan) }] : [];
  });

/**
 * Puts activities that share time together: each one shares some with another in its group. They
 * have to be in time order. What is over, finished or a trip stays alone.
 */
export function groupSameTime(entries: readonly Timed[], now: Date): Timed[][] {
  const groups: Timed[][] = [];
  // Later ones start later, so only the newest group can still share time with them.
  let open: Timed[] | undefined;
  for (const entry of entries) {
    const plan = planOf(entry.activity);
    const counts =
      takesTime(entry.activity) && entry.moments.end > now && plan !== null && !isLong(plan);
    if (counts && open?.some(({ moments }) => isSameTime(moments, entry.moments))) {
      open.push(entry);
      continue;
    }
    const group = [entry];
    groups.push(group);
    if (counts) open = group;
  }
  return groups;
}

/** The time that two activities share, or all of the time that a larger group takes. */
export function timeOfGroup(group: readonly Timed[]): Moments {
  const starts = group.map(({ moments }) => moments.start.getTime());
  const ends = group.map(({ moments }) => moments.end.getTime());
  return group.length === 2
    ? { start: new Date(Math.max(...starts)), end: new Date(Math.min(...ends)) }
    : { start: new Date(Math.min(...starts)), end: new Date(Math.max(...ends)) };
}

/** How many of a list to fold. Never one: its row takes no more room than the button for it. */
export const foldedOf = (count: number, shown: number): number =>
  count - shown > 1 ? count - shown : 0;
