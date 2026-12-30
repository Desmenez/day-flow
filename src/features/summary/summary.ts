import type { ActivityRepository, ActivitySummary } from '@/db/repositories/activity-repository';
import { isLong, lengthOf, planOf, type Day } from '@/features/activities/plan';
import type { RepeatReader } from '@/features/activities/repeats';
import { step, weekOf } from '@/features/calendar/calendar';
import { categoriesOf } from '@/features/templates/category-choice';
import { dayOf } from '@/features/today/day-of';
import { shiftDate, toInstant } from '@/utils/wall-time';

import { ENERGY_WORDS, readEnergy } from './read-energy';

export const PERIODS = ['week', 'month'] as const;
export type Period = (typeof PERIODS)[number];

/** Whose plans are something to eat, so that the user can be told that calories are missing. */
const FOOD = ['cooking', 'meals'];
const MINUTE_MS = 60_000;
/** Started and never completed. Without a planned time, nobody knows how long it took. */
const LONGEST_MINUTES = 8 * 60;

/** Numbers for each day are in the order of the dates. */
export type Totals = {
  done: number;
  /** With those that were skipped, or weren't done before their day was over. */
  total: number;
  minutes: number[];
  /** In kcal. */
  energy: number[];
  /** How many completed food plans don't say how many calories they have. */
  withoutEnergy: number;
};
export type PlanTotals = Totals & {
  key: string;
  title: string;
  categoryId: string;
  icon: string | null;
  color: string | null;
};
/** What a plan adds to one of its categories. */
export type PlanShare = {
  plan: PlanTotals;
  minutes: number;
  /** The IDs of the categories that it shares its time with. */
  sharedWith: string[];
};
/**
 * An activity with several categories is counted in each of them, but its minutes and calories are
 * divided between them. So all categories together are never more than what was really done.
 */
export type CategoryTotals = Totals & { categoryId: string; plans: PlanShare[] };
/** Only categories and plans of which something was done, those with the most time first. */
export type Summary = Totals & {
  dates: string[];
  categories: CategoryTotals[];
  plans: PlanTotals[];
};

export const sumOf = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0);

/** The dates of the week or month that has this date. */
export function datesOf(period: Period, date: string, firstWeekday: number): string[] {
  if (period === 'week') return weekOf(date, firstWeekday);
  const dates: string[] = [];
  const next = step('month', date, 1, firstWeekday);
  for (let day = `${date.slice(0, 7)}-01`; day < next; day = shiftDate(day, 1)) dates.push(day);
  return dates;
}

/**
 * How long something took: from Start to Complete. If it was completed without Start, right after
 * it, or was forgotten and stayed open, the planned time says more.
 */
export function minutesOf(activity: ActivitySummary): number {
  const { startedAt, finishedAt, durationMinutes } = activity;
  const plan = planOf(activity);
  const planned = plan ? lengthOf(plan) : durationMinutes;
  const real =
    startedAt && finishedAt ? (finishedAt.getTime() - startedAt.getTime()) / MINUTE_MS : 0;
  if (real < 1) return planned ?? 0;
  if (planned) return real > planned * 2 ? planned : Math.round(real);
  return real > LONGEST_MINUTES ? 0 : Math.round(real);
}

/** The same plan has the same name, whether it repeats or was copied. */
const keyOf = ({ categoryId, title }: ActivitySummary) =>
  `${categoryId} ${title.trim().toLowerCase()}`;

const byTime = (a: Totals, b: Totals) => sumOf(b.minutes) - sumOf(a.minutes) || b.done - a.done;

/** One of `count` nearly equal whole parts, which are `value` together. The first are larger. */
export const partOf = (value: number, count: number, index: number) =>
  Math.floor(value / count) + (index < value % count ? 1 : 0);

const addTo = (values: number[], index: number, value: number) => {
  values[index] = (values[index] ?? 0) + value;
};

/**
 * What was done on these dates. An activity belongs to its planned day, as on Today, also if it
 * was completed later. A trip isn't counted: it has plans of its own, and would hide them.
 */
export function summarize(
  activities: readonly ActivitySummary[],
  energyOf: (activity: ActivitySummary) => number | undefined,
  dates: string[],
  { today, timeZone }: Day,
): Summary {
  const newTotals = (): Totals => ({
    done: 0,
    total: 0,
    minutes: dates.map(() => 0),
    energy: dates.map(() => 0),
    withoutEnergy: 0,
  });
  const all = newTotals();
  const categories = new Map<string, CategoryTotals>();
  const plans = new Map<string, PlanTotals>();

  for (const activity of activities) {
    const plan = planOf(activity);
    const day = plan && isLong(plan) ? undefined : dayOf(activity, timeZone);
    const index = day ? dates.indexOf(day) : -1;
    const { status, categoryId, title, icon, color } = activity;
    const isDone = status === 'completed';
    // What is still open today or later can be done yet.
    if (!day || index < 0 || (!isDone && status !== 'skipped' && day >= today)) continue;

    const key = keyOf(activity);
    let ofPlan = plans.get(key);
    if (!ofPlan) {
      ofPlan = { ...newTotals(), key, title: title.trim(), categoryId, icon, color };
      plans.set(key, ofPlan);
    }
    const ids = categoriesOf(activity);
    const minutes = isDone ? minutesOf(activity) : 0;
    const energy = isDone ? energyOf(activity) : undefined;
    const lacksEnergy = energy === undefined && ids.some((id) => FOOD.includes(id));
    const add = (totals: Totals, place = 0, count = 1) => {
      totals.total += 1;
      if (!isDone) return;
      totals.done += 1;
      addTo(totals.minutes, index, partOf(minutes, count, place));
      addTo(totals.energy, index, partOf(energy ?? 0, count, place));
      if (lacksEnergy) totals.withoutEnergy += 1;
    };
    add(all);
    add(ofPlan);
    for (const [place, id] of ids.entries()) {
      let ofCategory = categories.get(id);
      if (!ofCategory) {
        ofCategory = { ...newTotals(), categoryId: id, plans: [] };
        categories.set(id, ofCategory);
      }
      add(ofCategory, place, ids.length);
      if (!isDone) continue;
      let share = ofCategory.plans.find(({ plan }) => plan === ofPlan);
      if (!share) {
        share = { plan: ofPlan, minutes: 0, sharedWith: [] };
        ofCategory.plans.push(share);
      }
      share.minutes += partOf(minutes, ids.length, place);
      const others = ids.filter((other) => other !== id);
      share.sharedWith = [...new Set([...share.sharedWith, ...others])];
    }
  }

  return {
    ...all,
    dates,
    categories: [...categories.values()]
      .filter(({ done }) => done > 0)
      .map((category) => ({
        ...category,
        plans: category.plans.sort((a, b) => b.minutes - a.minutes || b.plan.done - a.plan.done),
      }))
      .sort(byTime),
    plans: [...plans.values()].filter(({ done }) => done > 0),
  };
}

type Repository = Pick<ActivityRepository, 'listUnplannedBetween' | 'listTextsWith'>;

export function createSummaryReader(
  repository: Repository,
  repeats: Pick<RepeatReader, 'listPlannedBetween'>,
) {
  return (dates: string[], day: Day): Summary => {
    const [first = day.today, last = first] = [dates[0], dates.at(-1)];
    // Plans of another time zone can be on another date there.
    const planned = repeats.listPlannedBetween(
      `${shiftDate(first, -2)}T00:00`,
      `${shiftDate(last, 3)}T00:00`,
    );
    const unplanned = repository.listUnplannedBetween(
      toInstant(`${first}T00:00`, day.timeZone),
      toInstant(`${shiftDate(last, 1)}T00:00`, day.timeZone),
    );
    const activities = [...planned, ...unplanned];
    const texts = repository.listTextsWith(
      ENERGY_WORDS,
      activities.flatMap(({ id, status }) => (status === 'completed' ? id : [])),
    );
    const energyOf = ({ id }: ActivitySummary) => {
      const text = texts.get(id);
      return text === undefined ? undefined : readEnergy(text);
    };
    return summarize(activities, energyOf, dates, day);
  };
}
