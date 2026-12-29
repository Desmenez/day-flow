import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { isSameTime, takesTime } from '@/features/activities/overlaps';
import { movePlanTo, planMoments, planOf } from '@/features/activities/plan';
import { addMinutes, dateOf, minutesBetween, shiftDate, type WallTime } from '@/utils/wall-time';

export const CALENDAR_VIEWS = ['day', 'week', 'month'] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];

const DAY_MINUTES = 24 * 60;
const SLOT_MINUTES = 30;

export type CalendarItem = {
  activity: ActivitySummary;
  /** By the clock in the phone's time zone. */
  start: WallTime;
  end: WallTime;
  /** Shares some of its time with another activity that isn't finished. */
  overlaps: boolean;
};

/** 1 is Sunday and 7 is Saturday, as Android counts them. */
const weekdayOf = (date: string): number => new Date(`${date}T00:00Z`).getUTCDay() + 1;

const daysFrom = (first: string, count: number): string[] =>
  Array.from({ length: count }, (_, day) => shiftDate(first, day));

export function weekOf(date: string, firstWeekday: number): string[] {
  return daysFrom(shiftDate(date, -((weekdayOf(date) - firstWeekday + 7) % 7)), 7);
}

/** The weeks that a month touches, so the first and last can hold days of other months. */
export function monthWeeks(date: string, firstWeekday: number): string[][] {
  const weeks: string[][] = [];
  let week = weekOf(`${date.slice(0, 7)}-01`, firstWeekday);
  while (weeks.length === 0 || week[0]?.slice(0, 7) === date.slice(0, 7)) {
    weeks.push(week);
    week = week.map((day) => shiftDate(day, 7));
  }
  return weeks;
}

/** The first and last date that a view shows. */
export function visibleDates(
  view: CalendarView,
  date: string,
  firstWeekday: number,
): [first: string, last: string] {
  if (view === 'day') return [date, date];
  const days = view === 'week' ? weekOf(date, firstWeekday) : monthWeeks(date, firstWeekday).flat();
  return [days[0] ?? date, days.at(-1) ?? date];
}

/** Whether both dates are in the same day, week or month. */
export function isSamePeriod(
  view: CalendarView,
  a: string,
  b: string,
  firstWeekday: number,
): boolean {
  if (view === 'day') return a === b;
  if (view === 'week') return weekOf(a, firstWeekday).includes(b);
  return a.slice(0, 7) === b.slice(0, 7);
}

/** The first date of the next day, week or month, or of the one before. */
export function step(
  view: CalendarView,
  date: string,
  direction: 1 | -1,
  firstWeekday: number,
): string {
  if (view === 'day') return shiftDate(date, direction);
  if (view === 'week') return weekOf(shiftDate(date, 7 * direction), firstWeekday)[0] ?? date;
  const firstOfMonth = `${date.slice(0, 7)}-01`;
  // From the 1st, 31 days is always in the next month and 1 day back in the one before.
  return `${shiftDate(firstOfMonth, direction === 1 ? 31 : -1).slice(0, 7)}-01`;
}

/** Activities with a planned time, in time order, as seen from the phone's time zone. */
export function toCalendarItems(activities: ActivitySummary[], timeZone: string): CalendarItem[] {
  const planned = activities
    .flatMap((activity) => {
      const plan = planOf(activity);
      return plan
        ? [{ activity, moments: planMoments(plan), local: movePlanTo(plan, timeZone) }]
        : [];
    })
    .sort((a, b) => a.moments.start.getTime() - b.moments.start.getTime());

  const overlapping = new Set<ActivitySummary>();
  const busy = planned.filter(({ activity }) => takesTime(activity));
  busy.forEach(({ activity, moments }, index) => {
    for (const other of busy.slice(index + 1)) {
      // In order of start, so none of the rest overlaps this one either.
      if (!isSameTime(moments, other.moments)) break;
      overlapping.add(activity).add(other.activity);
    }
  });

  return planned.map(({ activity, local }) => ({
    activity,
    start: local.start,
    end: local.end,
    overlaps: overlapping.has(activity),
  }));
}

/** An activity belongs to the date it starts on. */
export function groupByDate(items: CalendarItem[]): ReadonlyMap<string, CalendarItem[]> {
  const byDate = new Map<string, CalendarItem[]>();
  for (const item of items) {
    const date = dateOf(item.start);
    const sameDate = byDate.get(date);
    if (sameDate) sameDate.push(item);
    else byDate.set(date, [item]);
  }
  return byDate;
}

/** Minutes from midnight. */
type Block = { item: CalendarItem; top: number; bottom: number };

export type DayLayout = {
  /** `lanes` is how many share the width: 1 or 2. */
  blocks: (Block & { lane: number; lanes: number; isBesideMore: boolean })[];
  /** Activities without room, as one button for each group. */
  more: { top: number; count: number }[];
};

const LANES = 2;
const share = (a: Block, b: Block) => a.top < b.bottom && b.top < a.bottom;

/**
 * Places a day's activities on a timeline, side by side when they would cover each other.
 * Only the part on this date is shown. Short ones are drawn as `minMinutes` long, so two
 * can be side by side without overlapping in time.
 */
export function layoutDay(items: CalendarItem[], date: string, minMinutes: number): DayLayout {
  const midnight = `${date}T00:00`;
  const blocks = items
    .flatMap((item): Block[] => {
      const start = minutesBetween(midnight, item.start);
      const end = minutesBetween(midnight, item.end);
      // One that ends at midnight isn't on the next day.
      if (start >= DAY_MINUTES || (start < 0 && end <= 0)) return [];
      const top = Math.min(Math.max(start, 0), DAY_MINUTES - minMinutes);
      return [{ item, top, bottom: Math.max(Math.min(end, DAY_MINUTES), top + minMinutes) }];
    })
    .sort((a, b) => a.top - b.top);

  const groups: Block[][] = [];
  let groupBottom = -1;
  for (const block of blocks) {
    if (block.top >= groupBottom) groups.push([]);
    groups.at(-1)?.push(block);
    groupBottom = Math.max(groupBottom, block.bottom);
  }

  const layout: DayLayout = { blocks: [], more: [] };
  for (const group of groups) {
    const lanes: Block[][] = [];
    const hidden: Block[] = [];
    // Those still to do get the room first.
    const byImportance = [...group].sort(
      (a, b) => Number(takesTime(b.item.activity)) - Number(takesTime(a.item.activity)),
    );
    for (const block of byImportance) {
      const free = lanes.find((lane) => !lane.some((other) => share(block, other)));
      if (free) free.push(block);
      else if (lanes.length < LANES) lanes.push([block]);
      else hidden.push(block);
    }
    lanes.forEach((lane, index) => {
      for (const block of lane) {
        layout.blocks.push({
          ...block,
          lane: index,
          lanes: lanes.length,
          isBesideMore: hidden.length > 0,
        });
      }
    });
    if (hidden.length > 0) {
      const top = Math.min(...hidden.map((block) => block.top));
      layout.more.push({ top, count: hidden.length });
    }
  }
  layout.blocks.sort((a, b) => a.top - b.top || a.lane - b.lane);
  return layout;
}

/** The half hour at this place on a day's timeline, or nothing if it has passed. */
export function slotAt(date: string, minutes: number, now: WallTime): WallTime | undefined {
  const last = DAY_MINUTES - SLOT_MINUTES;
  const slot = Math.min(Math.max(Math.floor(minutes / SLOT_MINUTES) * SLOT_MINUTES, 0), last);
  const start = addMinutes(`${date}T00:00`, slot);
  return addMinutes(start, SLOT_MINUTES) > now ? start : undefined;
}
