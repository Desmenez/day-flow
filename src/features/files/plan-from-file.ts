import {
  firstPlan,
  movePlanTo,
  planMoments,
  suggestPlan,
  type PlanChoice,
} from '@/features/activities/plan';
import { DEFAULT_REMINDER } from '@/features/reminders/reminders';
import { minutesBetween } from '@/utils/wall-time';

import type { ImportedActivity } from './file-format';

/** The plan to suggest for an activity from a file. `hasPassed` if its own time is over. */
export function planFromFile(
  { plan, reminder, repeat }: Pick<ImportedActivity, 'plan' | 'reminder' | 'repeat'>,
  now: Date,
  timeZone: string,
): { choice: PlanChoice; hasPassed: boolean } {
  if (!plan) {
    const suggested = suggestPlan(null, now, timeZone);
    return {
      choice: { plan: suggested, reminder: DEFAULT_REMINDER, repeat: null },
      hasPassed: false,
    };
  }
  // A repeat keeps the clock time of its own zone.
  if (repeat) {
    return { choice: { plan: firstPlan(plan, repeat, now), reminder, repeat }, hasPassed: false };
  }
  if (planMoments(plan).end > now) {
    return { choice: { plan: movePlanTo(plan, timeZone), reminder, repeat }, hasPassed: false };
  }
  const length = minutesBetween(plan.start, plan.end);
  return {
    choice: { plan: suggestPlan(length, now, timeZone), reminder, repeat },
    hasPassed: true,
  };
}
