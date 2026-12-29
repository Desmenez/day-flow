import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { isSameTime, takesTime } from '@/features/activities/overlaps';
import { isLong, movePlanTo, planMoments, planOf } from '@/features/activities/plan';
import {
  addMinutes,
  dateOf,
  daysBetween,
  minutesBetween,
  shiftDate,
  type WallTime,
} from '@/utils/wall-time';

export const CALENDAR_VIEWS = ['day', 'week', 'month'] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];

const DAY_MINUTES = 24 * 60;
const SLOT_MINUTES = 30;

export type CalendarItem = {
  activity: ActivitySummary;
  /** By the clock in the phone's time zone. */
  start: WallTime;
  end: WallTime;
  /** Takes a day or longer, so it is a bar above the other activities. */
  isLong: boolean;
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
        ? [
            {
              activity,
              moments: planMoments(plan),
              local: movePlanTo(plan, timeZone),
              isLong: isLong(plan),
            },
          ]
        : [];
    })
    .sort((a, b) => a.moments.start.getTime() - b.moments.start.getTime());

  const overlapping = new Set<ActivitySummary>();
  const busy = planned.filter(({ activity }) => takesTime(activity));
  // A trip has plans of its own, so only two long ones or two short ones overlap.
  for (const group of [busy.filter((one) => one.isLong), busy.filter((one) => !one.isLong)]) {
    group.forEach(({ activity, moments }, index) => {
      for (const other of group.slice(index + 1)) {
        // In order of start, so none of the rest overlaps this one either.
        if (!isSameTime(moments, other.moments)) break;
        overlapping.add(activity).add(other.activity);
      }
    });
  }

  return planned.map(({ activity, local, isLong }) => ({
    activity,
    start: local.start,
    end: local.end,
    isLong,
    overlaps: overlapping.has(activity),
  }));
}

/** The last date an activity is on. One that ends at midnight isn't on the next day. */
export function lastDateOf({ start, end }: Pick<CalendarItem, 'start' | 'end'>): string {
  return end > start ? dateOf(addMinutes(end, -1)) : dateOf(start);
}

/** An activity belongs to the date it starts on, and a long one to all of its dates. */
export const isOnDate = (item: CalendarItem, date: string): boolean =>
  dateOf(item.start) === date ||
  (item.isLong && dateOf(item.start) < date && date <= lastDateOf(item));

/** `dates` are the dates to look at. Those without activities have an empty list. */
export function groupByDate(
  items: readonly CalendarItem[],
  dates: readonly string[],
): ReadonlyMap<string, CalendarItem[]> {
  return new Map(dates.map((date) => [date, items.filter((item) => isOnDate(item, date))]));
}

/** How many of these activities there are, and how many are completed. Skipped ones don't count. */
export function countOf(items: readonly CalendarItem[]): { total: number; done: number } {
  const counted = items.filter(({ activity }) => activity.status !== 'skipped');
  const done = counted.filter(({ activity }) => activity.status === 'completed').length;
  return { total: counted.length, done };
}

/** Which of its days a long activity is on, counted from 1. */
export function dayOfLong(item: CalendarItem, date: string): { day: number; days: number } {
  return {
    day: daysBetween(item.start, date) + 1,
    days: daysBetween(item.start, lastDateOf(item)) + 1,
  };
}

/** Trips and events have their name in Month. Everything else there is only a dot. */
export const hasName = ({ activity, isLong }: Pick<CalendarItem, 'activity' | 'isLong'>): boolean =>
  isLong || activity.isEvent;

/** An activity in a week, from one column to another. Bars in one lane don't touch. */
export type Bar = {
  item: CalendarItem;
  first: number;
  last: number;
  lane: number;
  isFromBefore: boolean;
  isToNext: boolean;
};

/** The bars of a week: for long activities, or for all that `isBar` chooses. Long ones come first. */
export function barsOf(
  items: readonly CalendarItem[],
  week: readonly string[],
  isBar: (item: CalendarItem) => boolean = (item) => item.isLong,
): Bar[] {
  const bars: Bar[] = [];
  const chosen = items.filter(isBar).sort((a, b) => Number(b.isLong) - Number(a.isLong));
  for (const item of chosen) {
    const on = week.flatMap((date, column) => (isOnDate(item, date) ? column : []));
    const [first, last] = [on[0], on.at(-1)];
    if (first === undefined || last === undefined) continue;
    let lane = 0;
    while (bars.some((bar) => bar.lane === lane && bar.last >= first && bar.first <= last)) {
      lane += 1;
    }
    bars.push({
      item,
      first,
      last,
      lane,
      isFromBefore: dateOf(item.start) < (week[first] ?? ''),
      isToNext: lastDateOf(item) > (week[last] ?? ''),
    });
  }
  return bars;
}

/** Minutes from midnight. */
type Block = {
  item: CalendarItem;
  top: number;
  bottom: number;
  /** Began the day before. */
  isFromBefore: boolean;
  /** Goes on after midnight. */
  isToNext: boolean;
};

export type DayLayout = {
  /** `lanes` is how many share the width: 1 or 2. */
  blocks: (Block & { lane: number; lanes: number; isBesideMore: boolean })[];
  /** Activities without room, as one button for each group. */
  more: { top: number; bottom: number; items: CalendarItem[] }[];
};

const LANES = 2;
const share = (a: Block, b: Block) => a.top < b.bottom && b.top < a.bottom;

/**
 * Places a day's activities on a timeline, side by side when they would cover each other.
 * Only the part on this date is shown. Long ones are bars instead, see `barsOf`. Short ones are
 * drawn as `minMinutes` long, so two can be side by side without overlapping in time.
 */
export function layoutDay(items: CalendarItem[], date: string, minMinutes: number): DayLayout {
  const midnight = `${date}T00:00`;
  const blocks = items
    .flatMap((item): Block[] => {
      if (item.isLong) return [];
      const start = minutesBetween(midnight, item.start);
      const end = minutesBetween(midnight, item.end);
      // One that ends at midnight isn't on the next day.
      if (start >= DAY_MINUTES || (start < 0 && end <= 0)) return [];
      const top = Math.min(Math.max(start, 0), DAY_MINUTES - minMinutes);
      return [
        {
          item,
          top,
          bottom: Math.max(Math.min(end, DAY_MINUTES), top + minMinutes),
          isFromBefore: start < 0,
          isToNext: end > DAY_MINUTES,
        },
      ];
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
      const bottom = Math.max(...hidden.map((block) => block.bottom));
      layout.more.push({ top, bottom, items: hidden.map(({ item }) => item) });
    }
  }
  layout.blocks.sort((a, b) => a.top - b.top || a.lane - b.lane);
  return layout;
}

const [SHORTEST_FREE, LONGEST_FREE] = [30, 180];

/**
 * Free times between two activities of a day, from `now` on. In minutes from midnight. A whole
 * free morning isn't one: that is clear without saying it.
 */
export function freeTimes(
  blocks: readonly Pick<Block, 'top' | 'bottom'>[],
  date: string,
  now: WallTime,
): { start: number; end: number }[] {
  const passed = minutesBetween(`${date}T00:00`, now);
  const free: { start: number; end: number }[] = [];
  let busyUntil: number | undefined;
  for (const { top, bottom } of [...blocks].sort((a, b) => a.top - b.top)) {
    if (busyUntil !== undefined) {
      // On a quarter of an hour, and not in the past.
      const start = Math.ceil(Math.max(busyUntil, passed) / 15) * 15;
      const length = top - start;
      if (length >= SHORTEST_FREE && length <= LONGEST_FREE) free.push({ start, end: top });
    }
    busyUntil = Math.max(busyUntil ?? 0, bottom);
  }
  return free;
}

/** The half hour at this place on a day's timeline, or nothing if it has passed. */
export function slotAt(date: string, minutes: number, now: WallTime): WallTime | undefined {
  const last = DAY_MINUTES - SLOT_MINUTES;
  const slot = Math.min(Math.max(Math.floor(minutes / SLOT_MINUTES) * SLOT_MINUTES, 0), last);
  const start = addMinutes(`${date}T00:00`, slot);
  return addMinutes(start, SLOT_MINUTES) > now ? start : undefined;
}
