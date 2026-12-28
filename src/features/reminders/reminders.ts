import type { Plan } from '@/db/repositories/activity-repository';
import { describePlan, type DescribeOptions } from '@/features/activities/describe-plan';
import { planMoments, planOf } from '@/features/activities/plan';
import type { Translate } from '@/i18n/use-i18n';
import { dateOf, toWallTime } from '@/utils/wall-time';

const MINUTE_MS = 60_000;
const DAY_MINUTES = 24 * 60;

/** Minutes before the start. Null is no reminder. */
export const REMINDER_CHOICES = [null, 0, 10, 30, 60, DAY_MINUTES] as const;
export const DEFAULT_REMINDER = 10;

export type Reminder = { activityId: string; at: Date; title: string; body: string };

type PlannedActivity = {
  id: string;
  title: string;
  plannedStart: string | null;
  plannedEnd: string | null;
  plannedTimeZone: string | null;
  reminderMinutes: number | null;
};

/** For example "None", "At the start" or "10 min before". */
export function describeReminder(minutes: number | null, t: Translate): string {
  if (minutes === null) return t('reminder.none');
  if (minutes === 0) return t('reminder.atStart');
  if (minutes % DAY_MINUTES === 0) return t('reminder.daysBefore', { days: minutes / DAY_MINUTES });
  if (minutes % 60 === 0) return t('reminder.hoursBefore', { hours: minutes / 60 });
  return t('reminder.minutesBefore', { minutes });
}

/** The exact moment of the reminder, however the clocks change before the start. */
export function reminderMoment(plan: Plan, minutes: number): Date {
  return new Date(planMoments(plan).start.getTime() - minutes * MINUTE_MS);
}

/** The reminders that activities not started yet should have, past ones included. */
export function listReminders(
  planned: readonly PlannedActivity[],
  options: Omit<DescribeOptions, 'now'>,
): Reminder[] {
  return planned.flatMap((activity) => {
    const plan = planOf(activity);
    if (!plan || activity.reminderMinutes === null) return [];
    const at = reminderMoment(plan, activity.reminderMinutes);
    const { day, time } = describePlan(plan, { ...options, now: at });
    const startsSameDay =
      dateOf(toWallTime(at, options.timeZone)) ===
      dateOf(toWallTime(planMoments(plan).start, options.timeZone));
    // "Tomorrow" has to be true when the reminder arrives, not when it is set.
    const body = startsSameDay ? time : `${day}, ${time}`;
    return [{ activityId: activity.id, at, title: activity.title, body }];
  });
}
