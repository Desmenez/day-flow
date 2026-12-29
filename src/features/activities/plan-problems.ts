import { reminderMoment } from '@/features/reminders/reminders';

import { findPlanError, firstOf, type PlanChoice, type PlanError } from './plan';

export type PlanProblems = { error: PlanError | undefined; isReminderPast: boolean };

/** What is wrong with a choice at this moment. A past reminder doesn't stop the user. */
export function findPlanProblems(choice: PlanChoice, now: Date): PlanProblems {
  const { reminder, repeat } = choice;
  const plan = firstOf(choice, now);
  const error = findPlanError(plan, repeat, now);
  // In a repeat, only the first one would be missing.
  const isReminderPast =
    !error && !repeat && reminder !== null && reminderMoment(plan, reminder) <= now;
  return { error, isReminderPast };
}
