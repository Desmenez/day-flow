import type { ActivitySummary } from '@/db/repositories/activity-repository';
import type { TemplateSummary } from '@/db/repositories/template-repository';
import { planMoments, planOf } from '@/features/activities/plan';
import { dateOf, daysBetween, toWallTime } from '@/utils/wall-time';

/** What the Library shows of everything the user has. Without React or the app's database. */

/** The groups with a page of their own. `all` is only for searching. */
export const LIBRARY_GROUPS = [
  'scheduled',
  'events',
  'repeats',
  'templates',
  'done',
  'all',
] as const;
export type LibraryGroup = (typeof LIBRARY_GROUPS)[number];

export const isLibraryGroup = (name: string | undefined): name is LibraryGroup =>
  LIBRARY_GROUPS.some((group) => group === name);

const momentsOf = (activity: ActivitySummary) => {
  const plan = planOf(activity);
  return plan && planMoments(plan);
};

/** Started or, if not, how much it says about a repeat: 0 for the most. */
function rankOf(activity: ActivitySummary, now: Date): number {
  if (activity.status === 'in_progress') return 0;
  const moments = momentsOf(activity);
  return moments && moments.end > now ? 1 : 2;
}

const startOf = (activity: ActivitySummary): number =>
  momentsOf(activity)?.start.getTime() ?? activity.startedAt?.getTime() ?? 0;

/**
 * One line for each repeat, or a daily one would fill the list: the date that was started, or
 * the next one, or the last one that wasn't done. In time order.
 */
export function onePerRepeat(activities: readonly ActivitySummary[], now: Date): ActivitySummary[] {
  const best = new Map<string, ActivitySummary>();
  for (const activity of activities) {
    const key = activity.seriesId ?? activity.id;
    const other = best.get(key);
    if (!other || isBetter(activity, other, now)) best.set(key, activity);
  }
  return [...best.values()].sort((a, b) => startOf(a) - startOf(b));
}

function isBetter(activity: ActivitySummary, other: ActivitySummary, now: Date): boolean {
  const [rank, otherRank] = [rankOf(activity, now), rankOf(other, now)];
  if (rank !== otherRank) return rank < otherRank;
  // Of those that are over, the latest is the one that still counts.
  return rank === 2 ? startOf(activity) > startOf(other) : startOf(activity) < startOf(other);
}

/** Where a plan is in a list: waiting to be finished, or by its day, or by its month. */
export type PlanSection = {
  /** Such as "2027-01" for a month. */
  key: 'notFinished' | 'today' | 'tomorrow' | (string & {});
  data: ActivitySummary[];
};

/** Puts plans that are in time order under their day or month, by the phone's clock. */
export function groupPlans(
  plans: readonly ActivitySummary[],
  now: Date,
  timeZone: string,
): PlanSection[] {
  const today = dateOf(toWallTime(now, timeZone));
  const keyOf = (activity: ActivitySummary) => {
    const moments = momentsOf(activity);
    if (activity.status === 'in_progress' || !moments || moments.end <= now) return 'notFinished';
    const date = dateOf(toWallTime(moments.start, timeZone));
    const days = daysBetween(today, date);
    return days <= 0 ? 'today' : days === 1 ? 'tomorrow' : date.slice(0, 7);
  };
  const sections = new Map<string, ActivitySummary[]>([['notFinished', []]]);
  for (const plan of plans) {
    const key = keyOf(plan);
    sections.set(key, [...(sections.get(key) ?? []), plan]);
  }
  return [...sections].flatMap(([key, data]) => (data.length > 0 ? { key, data } : []));
}

/** A line of the Library: something planned, or a template. */
export type LibraryItem =
  | { kind: 'plan'; id: string; activity: ActivitySummary }
  | { kind: 'template'; id: string; template: TemplateSummary };

export const planItem = (activity: ActivitySummary): LibraryItem => ({
  kind: 'plan',
  id: activity.id,
  activity,
});
export const templateItem = (template: TemplateSummary): LibraryItem => ({
  kind: 'template',
  id: template.id,
  template,
});

const changedAt = (item: LibraryItem) =>
  (item.kind === 'plan' ? item.activity : item.template).updatedAt.getTime();

/** What the user made or changed last, plans and templates together. */
export const lastChanged = (items: readonly LibraryItem[], count: number): LibraryItem[] =>
  [...items].sort((a, b) => changedAt(b) - changedAt(a)).slice(0, count);

/** What belongs in a group of planned activities. One can be in several, such as a birthday. */
export function plansIn(
  group: 'scheduled' | 'events' | 'repeats',
  plans: readonly ActivitySummary[],
  now: Date,
): ActivitySummary[] {
  return plans.filter((plan) => {
    // An event or a repeat that is over only waits to be ticked off, under "Scheduled".
    const isCurrent = rankOf(plan, now) < 2;
    if (group === 'events') return plan.isEvent && isCurrent;
    if (group === 'repeats') return plan.seriesId !== null && isCurrent;
    return true;
  });
}
