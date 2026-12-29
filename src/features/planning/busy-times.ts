import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { takesTime } from '@/features/activities/overlaps';
import { isLong, movePlanTo, planMoments, planOf } from '@/features/activities/plan';
import { dateOf, shiftDate, toWallTime, type WallTime } from '@/utils/wall-time';

/** How many days the prompt lists, today included. */
export const PROMPT_DAYS = 14;

/** Only a time. What the user does then isn't part of it, so it can't end up in a prompt. */
export type BusyTime = { start: WallTime; end: WallTime };

export const busyKey = ({ start, end }: BusyTime): string => `${start}/${end}`;

/** The first and last date that the prompt lists. */
export function promptDates(now: Date, timeZone: string): [first: string, last: string] {
  const today = dateOf(toWallTime(now, timeZone));
  return [today, shiftDate(today, PROMPT_DAYS - 1)];
}

/**
 * When the user has something planned that isn't over, by the phone's clock and in order. Without
 * trips: the user can plan something during one.
 */
export function listBusyTimes(
  activities: readonly ActivitySummary[],
  now: Date,
  timeZone: string,
): BusyTime[] {
  const [, last] = promptDates(now, timeZone);
  const times = new Map<string, BusyTime>();
  for (const activity of activities) {
    const plan = planOf(activity);
    if (!plan || isLong(plan) || !takesTime(activity) || planMoments(plan).end <= now) continue;
    const { start, end } = movePlanTo(plan, timeZone);
    if (dateOf(start) <= last) times.set(busyKey({ start, end }), { start, end });
  }
  return [...times.values()].sort((a, b) => (busyKey(a) < busyKey(b) ? -1 : 1));
}
