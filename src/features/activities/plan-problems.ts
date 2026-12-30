import { DEFAULT_REMINDER, reminderMoment } from '@/features/reminders/reminders';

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

/**
 * The reminder that Dayflow suggests, until the user chooses one. For something that begins in a
 * few minutes, that is its start: a warning about a reminder that nobody chose helps nobody.
 */
export function withSuggestedReminder(choice: PlanChoice, now: Date): PlanChoice {
  if (!choice.suggestsReminder) return choice;
  const usual = { ...choice, reminder: DEFAULT_REMINDER };
  const reminder = findPlanProblems(usual, now).isReminderPast ? 0 : DEFAULT_REMINDER;
  return reminder === choice.reminder ? choice : { ...choice, reminder };
}
