import type { ActivitySummary, Plan } from '@/db/repositories/activity-repository';
import type { Repeat } from '@/db/repositories/occurrences';
import { firstDate, nextDate } from '@/utils/recurrence';
import {
  addMinutes,
  dateOf,
  minutesBetween,
  shiftDate,
  timeOf,
  toInstant,
  toWallTime,
  withDate,
  type WallTime,
} from '@/utils/wall-time';

const DAY_MINUTES = 24 * 60;
const DEFAULT_MINUTES = 30;
const STEP_MINUTES = 30;

type PlannedColumns = Pick<ActivitySummary, 'plannedStart' | 'plannedEnd' | 'plannedTimeZone'>;

/** The activity's plan, or null if it never had one. */
export function planOf(activity: PlannedColumns): Plan | null {
  const { plannedStart: start, plannedEnd: end, plannedTimeZone: timeZone } = activity;
  return start && end && timeZone ? { start, end, timeZone } : null;
}

/** The exact moments a plan starts and ends. Reminders will use the start. */
export function planMoments({ start, end, timeZone }: Plan): { start: Date; end: Date } {
  const startsAt = toInstant(start, timeZone);
  const endsAt = toInstant(end, timeZone);
  // A daylight saving change can move the start past the end.
  return { start: startsAt, end: endsAt < startsAt ? startsAt : endsAt };
}

/**
 * Whether a plan takes a day or longer, such as a trip. It goes on beside the other plans of its
 * days, so it is shown as a bar above them, and doesn't overlap them. A repeat is always shorter.
 */
export const isLong = ({ start, end }: Pick<Plan, 'start' | 'end'>): boolean =>
  minutesBetween(start, end) >= DAY_MINUTES;

/** Today's date, and the phone's time zone. */
export type Day = { today: string; timeZone: string };

/** Whether a plan begins after today. It can't be started yet, and isn't among what is of today. */
export function isForLater(activity: PlannedColumns, { today, timeZone }: Day): boolean {
  const plan = planOf(activity);
  return plan !== null && dateOf(movePlanTo(plan, timeZone).start) > today;
}

export type PlanState = 'upcoming' | 'now' | 'overdue';

/** Where a plan that hasn't been started stands. It's overdue once its end has passed. */
export function planState(moments: { start: Date; end: Date }, now: Date): PlanState {
  if (now >= moments.end) return 'overdue';
  return now >= moments.start ? 'now' : 'upcoming';
}

/** How much of a plan's time has passed, from 0 to 1. */
export function shareOf({ start, end }: { start: Date; end: Date }, now: Date): number {
  const length = end.getTime() - start.getTime();
  if (length <= 0) return now >= end ? 1 : 0;
  return Math.min(1, Math.max(0, (now.getTime() - start.getTime()) / length));
}

/** The next half hour by the clock. */
export function nextHalfHour(now: Date, timeZone: string): WallTime {
  const wall = toWallTime(now, timeZone);
  const minutes = minutesBetween(`${dateOf(wall)}T00:00`, wall);
  return addMinutes(wall, STEP_MINUTES - (minutes % STEP_MINUTES));
}

/**
 * A first suggestion: the next half hour, for as long as the template takes. With a later
 * `date`, the same time on that date. With a `time` too, exactly then.
 */
export function suggestPlan(
  durationMinutes: number | null,
  now: Date,
  timeZone: string,
  { date, time }: { date?: string; time?: string } = {},
): Plan {
  const next = nextHalfHour(now, timeZone);
  const isLater = date !== undefined && date > dateOf(next);
  const start = date && time ? `${date}T${time}` : isLater ? withDate(next, date) : next;
  const length = Math.min(durationMinutes ?? DEFAULT_MINUTES, DAY_MINUTES - 1);
  return { start, end: addMinutes(start, length), timeZone };
}

/** The same moments by the clock in another time zone. */
export function movePlanTo(plan: Plan, timeZone: string): Plan {
  if (plan.timeZone === timeZone) return plan;
  const { start, end } = planMoments(plan);
  return { start: toWallTime(start, timeZone), end: toWallTime(end, timeZone), timeZone };
}

/** Moves the start and keeps the length. */
export function moveStart(plan: Plan, start: WallTime): Plan {
  return { ...plan, start, end: addMinutes(start, minutesBetween(plan.start, plan.end)) };
}

export const setDate = (plan: Plan, date: string) => moveStart(plan, withDate(plan.start, date));

export const setStartTime = (plan: Plan, time: string) =>
  moveStart(plan, `${dateOf(plan.start)}T${time}`);

/** An end earlier than the start is on the next day. A long plan keeps its last day. */
export function setEndTime(plan: Plan, time: string): Plan {
  if (isLong(plan)) return { ...plan, end: `${dateOf(plan.end)}T${time}` };
  const end = `${dateOf(plan.start)}T${time}`;
  return { ...plan, end: time < timeOf(plan.start) ? addMinutes(end, DAY_MINUTES) : end };
}

export const setEndDate = (plan: Plan, date: string): Plan => ({
  ...plan,
  end: withDate(plan.end, date),
});

export const lengthOf = ({ start, end }: Pick<Plan, 'start' | 'end'>): number =>
  minutesBetween(start, end);

/** When to do an activity, how often, and how many minutes before it to remind the user. */
export type PlanChoice = {
  plan: Plan;
  reminder: number | null;
  repeat: Repeat | null;
  /** The reminder rings until it is answered. Empty is no, or as it was. */
  isAlarm?: boolean;
  /** Whether it is an event. Empty until the user says so, and then `isEventChoice` decides. */
  isEvent?: boolean;
  /** Whether a short plan that doesn't repeat is an event, as when the user writes it by hand. */
  eventByDefault?: boolean;
  /** The reminder follows the time, because the user hasn't chosen one yet. */
  suggestsReminder?: boolean;
};

/**
 * Whether a plan is an event, such as a date or a conference, and not a routine. Unless the user
 * chose, a trip is one, and something that repeats isn't.
 */
export const isEventChoice = ({
  plan,
  repeat,
  isEvent,
  eventByDefault = false,
}: Omit<PlanChoice, 'reminder'>): boolean =>
  isEvent ?? (repeat === null && (eventByDefault || isLong(plan)));

/** The same for a plan that was saved. What Dayflow wouldn't choose itself was the user's choice. */
export function savedEventChoice(
  isEvent: boolean,
  { plan, repeat }: Pick<PlanChoice, 'plan' | 'repeat'>,
): Pick<PlanChoice, 'isEvent' | 'eventByDefault'> {
  const expected = isEventChoice({ plan, repeat, eventByDefault: isEvent });
  return { eventByDefault: isEvent, isEvent: expected === isEvent ? undefined : isEvent };
}

/**
 * What a form changes: an activity that may repeat, one date of a repeat, or the repeat itself.
 * The dates of a repeat come from its pattern, so it has no date field.
 */
export type PlanTarget = 'activity' | 'date' | 'repeat';

/** The plan, or the first time of a repeat. */
export const firstOf = ({ plan, repeat }: PlanChoice, now: Date): Plan =>
  repeat ? firstPlan(plan, repeat, now) : plan;

/** The first time a repeat happens: on a date that fits its pattern, and not over yet. */
export function firstPlan(plan: Plan, { pattern }: Repeat, now: Date): Plan {
  const startDate = firstDate(pattern, dateOf(plan.start));
  let first = setDate(plan, startDate);
  // Without a length it is never over, but that is an error of its own.
  while (plan.end > plan.start && planMoments(first).end <= now) {
    // Counted from the start, so that "every second week" stays in step.
    const next = nextDate({ pattern, startDate, endDate: null }, shiftDate(dateOf(first.start), 1));
    if (!next) break;
    first = setDate(plan, next);
  }
  return first;
}

export type PlanError = 'noLength' | 'over' | 'noDates' | 'longRepeat';

/** `plan` is the first time, if it repeats. */
export function findPlanError(plan: Plan, repeat: Repeat | null, now: Date): PlanError | undefined {
  if (plan.end <= plan.start) return 'noLength';
  if (repeat && isLong(plan)) return 'longRepeat';
  if (repeat?.endDate && repeat.endDate < dateOf(plan.start)) return 'noDates';
  return planMoments(plan).end <= now ? 'over' : undefined;
}
