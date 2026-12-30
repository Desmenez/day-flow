import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { isForLater, isLong, planMoments, planOf } from '@/features/activities/plan';
import { groupSameTime, withMoments, type Timed } from '@/features/activities/same-time';
import { minutesBetween } from '@/utils/wall-time';

import { dayOf, type Day } from './day-of';

const MINUTE = 60_000;
/** What was started late or without a plan still has at least this long. */
const LEAST_MINUTES = 60;
/** With fewer than this today, tomorrow is shown too. */
const FEW = 3;

/** One place on Today: something that is being done, or what is planned at one time. */
export type TodayEntry =
  { kind: 'running'; activity: ActivitySummary } | { kind: 'planned'; group: Timed[] };

export type ArrangedToday = {
  /** On the large card: what is being done, or else what comes next. */
  first?: TodayEntry;
  later: TodayEntry[];
  /** Of today, and started and left, or overdue. */
  missed: ActivitySummary[];
  /** The same of earlier days. */
  fromEarlierDays: ActivitySummary[];
  /** So little is left that tomorrow is of use. */
  showsTomorrow: boolean;
};

type Sections = {
  inProgress: readonly ActivitySummary[];
  overdue: readonly ActivitySummary[];
  /** Not over, in time order. */
  today: readonly ActivitySummary[];
};

/**
 * Whether the user is probably still doing what they started: until its planned end, or for as
 * long as it takes from when it was started, if that is later.
 */
export function isBeingDone(activity: ActivitySummary, now: Date): boolean {
  const plan = planOf(activity);
  if (plan && planMoments(plan).end > now) return true;
  if (!activity.startedAt || (plan && isLong(plan))) return false;
  const minutes = Math.max(LEAST_MINUTES, plan ? minutesBetween(plan.start, plan.end) : 0);
  return activity.startedAt.getTime() + minutes * MINUTE > now.getTime();
}

/**
 * What comes next is first, and what was left behind is apart. Trips aren't part of this, and
 * neither is what was started before its day: on the large card, it was taken for today's.
 */
export function arrangeToday(
  { inProgress, overdue, today }: Sections,
  now: Date,
  day: Day,
): ArrangedToday {
  const started = inProgress.filter((activity) => !isForLater(activity, day));
  const running = started
    .filter((activity) => isBeingDone(activity, now))
    .sort((a, b) => (b.startedAt?.getTime() ?? 0) - (a.startedAt?.getTime() ?? 0));
  const [first, ...later]: TodayEntry[] = [
    ...running.map((activity) => ({ kind: 'running' as const, activity })),
    ...groupSameTime(withMoments(today), now).map((group) => ({ kind: 'planned' as const, group })),
  ];
  const left = [...started.filter((activity) => !running.includes(activity)), ...overdue];
  const isOfToday = (activity: ActivitySummary) => dayOf(activity, day.timeZone) === day.today;
  return {
    first,
    later,
    missed: left.filter(isOfToday),
    fromEarlierDays: left.filter((activity) => !isOfToday(activity)),
    showsTomorrow: running.length + today.length < FEW,
  };
}

/** How many activities these places have together. */
export const countEntries = (entries: readonly TodayEntry[]): number =>
  entries.reduce((sum, entry) => sum + (entry.kind === 'planned' ? entry.group.length : 1), 0);
