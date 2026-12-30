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
  {
    plan,
    reminder,
    isAlarm,
    repeat,
    isEvent,
  }: Pick<ImportedActivity, 'plan' | 'reminder' | 'isAlarm' | 'repeat' | 'isEvent'>,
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
  const kept = {
    reminder,
    repeat,
    ...(isAlarm ? { isAlarm } : {}),
    ...(isEvent === undefined ? {} : { isEvent }),
  };
  // A repeat keeps the clock time of its own zone.
  if (repeat) {
    return { choice: { plan: firstPlan(plan, repeat, now), ...kept }, hasPassed: false };
  }
  if (planMoments(plan).end > now) {
    return { choice: { plan: movePlanTo(plan, timeZone), ...kept }, hasPassed: false };
  }
  const length = minutesBetween(plan.start, plan.end);
  return {
    choice: { plan: suggestPlan(length, now, timeZone), ...kept },
    hasPassed: true,
  };
}
