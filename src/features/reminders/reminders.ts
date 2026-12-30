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

/** How many days ahead the reminders of repeats are set. */
export const REMINDER_DAYS = 60;
/** Android refuses more than 500 alarms from one app, and each takes a moment to set. */
export const MAX_REMINDERS = 300;
/** Takes the place of an activity's ID in the reminder to open Dayflow. */
export const TOP_UP_ID = 'top-up';

export type Reminder = {
  activityId: string;
  at: Date;
  title: string;
  body: string;
  /** Rings until the user answers, instead of a notification. */
  isAlarm?: boolean;
  /** What to do first. Only an alarm has room for it. */
  step?: string;
};

type PlannedActivity = {
  id: string;
  title: string;
  plannedStart: string | null;
  plannedEnd: string | null;
  plannedTimeZone: string | null;
  reminderMinutes: number | null;
  isAlarm?: boolean;
};

/** For example "None", "At the start" or "10 min before". */
export function describeReminder(minutes: number | null, t: Translate): string {
  if (minutes === null) return t('reminder.none');
  if (minutes === 0) return t('reminder.atStart');
  if (minutes % DAY_MINUTES === 0) return t('reminder.daysBefore', { days: minutes / DAY_MINUTES });
  if (minutes % 60 === 0) return t('reminder.hoursBefore', { hours: minutes / 60 });
  return t('reminder.minutesBefore', { minutes });
}

/** The same with how, for example "Alarm: At the start". */
export const describeReminderChoice = (
  minutes: number | null,
  isAlarm: boolean | undefined,
  t: Translate,
): string => {
  const reminder = describeReminder(minutes, t);
  return isAlarm && minutes !== null ? t('alarm.label', { reminder }) : reminder;
};

export const reminderIcon = (minutes: number | null, isAlarm: boolean | undefined) =>
  minutes === null
    ? 'notifications-off-outline'
    : isAlarm
      ? 'alarm-outline'
      : 'notifications-outline';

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
    const reminder = { activityId: activity.id, at, title: activity.title, body };
    return [activity.isAlarm ? { ...reminder, isAlarm: true } : reminder];
  });
}

/**
 * The reminders to set now. A repeat without an end has more than fit, so the nearest are
 * taken. If Dayflow isn't opened to set the rest, one that says so arrives a day before the
 * first that would be missing. `later` has reminders that are known to come after these.
 */
export function selectReminders(
  planned: readonly Reminder[],
  later: readonly Reminder[],
  now: Date,
  topUp: Pick<Reminder, 'title' | 'body'>,
): Reminder[] {
  const past = planned.filter(({ at }) => at <= now);
  const coming = planned
    .filter(({ at }) => at > now)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const left = [...coming.slice(MAX_REMINDERS), ...later].map(({ at }) => at.getTime());
  const selected = [...past, ...coming.slice(0, MAX_REMINDERS)];
  if (left.length === 0) return selected;
  const at = new Date(Math.min(...left) - DAY_MINUTES * MINUTE_MS);
  return [...selected, { activityId: TOP_UP_ID, at, ...topUp }];
}
