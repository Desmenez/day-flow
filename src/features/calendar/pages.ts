import { CALENDAR_VIEWS, isSamePeriod, step, visibleDates, type CalendarView } from './calendar';

/** A day, week or month that is drawn. Pages lie side by side, each in its own place. */
export type Page = {
  key: string;
  view: CalendarView;
  date: string;
  place: number;
};

export type Pages = {
  current: Page;
  /** From left to right, with the current one. */
  all: readonly Page[];
};

type Shown = { view: CalendarView; date: string };

/** What the calendar needs to know about dates. */
export type Calendar = { today: string; firstWeekday: number };

const keyOf = ({ view, date }: Shown, firstWeekday: number): string =>
  `${view} ${visibleDates(view, date, firstWeekday)[0]}`;

const inOrder = (pages: Page[]): Page[] => pages.sort((a, b) => a.place - b.place);

/** The date that the next page opens on, or the one before. That is today, if it has it. */
export function nextDate({ view, date }: Shown, direction: 1 | -1, calendar: Calendar): string {
  const { today, firstWeekday } = calendar;
  const next = step(view, date, direction, firstWeekday);
  return isSamePeriod(view, next, today, firstWeekday) ? today : next;
}

/** Whether "Back to today" has something to do. */
export function isAwayFromToday({ view, date }: Shown, { today, firstWeekday }: Calendar): boolean {
  return view === 'week' ? !isSamePeriod(view, date, today, firstWeekday) : date !== today;
}

export function beginPages(shown: Shown, firstWeekday: number): Pages {
  const current = { ...shown, key: keyOf(shown, firstWeekday), place: 0 };
  return { current, all: [current] };
}

/** To the right for a later date, or for a view that shows more. */
function directionTo(from: Shown, to: Shown): 1 | -1 {
  const isLater =
    from.view === to.view
      ? to.date > from.date
      : CALENDAR_VIEWS.indexOf(to.view) > CALENDAR_VIEWS.indexOf(from.view);
  return isLater ? 1 : -1;
}

/**
 * Makes another page the current one. However far away it is, it comes in right beside the last
 * one, which stays for as long as it can be seen. The same pages if nothing changed.
 */
export function turnTo(pages: Pages, shown: Shown, firstWeekday: number): Pages {
  const { current, all } = pages;
  const key = keyOf(shown, firstWeekday);
  if (key === current.key) {
    if (shown.date === current.date) return pages;
    // Another day of the same month.
    const changed = { ...current, date: shown.date };
    return { current: changed, all: all.map((page) => (page === current ? changed : page)) };
  }
  const next = { ...shown, key, place: current.place + directionTo(current, shown) };
  const others = all.filter((page) => page.key !== key && page.place !== next.place);
  return { current: next, all: inOrder([...others, next]) };
}

/** Only the current page and those on both sides of it, ready to be swiped to. */
export function withNeighbours(pages: Pages, calendar: Calendar): Pages {
  const { current, all } = pages;
  const beside = ([-1, 1] as const).map((direction): Page => {
    const shown = { view: current.view, date: nextDate(current, direction, calendar) };
    const key = keyOf(shown, calendar.firstWeekday);
    const place = current.place + direction;
    const known = all.find((page) => page.key === key && page.place === place);
    return known?.date === shown.date ? known : { ...shown, key, place };
  });
  if (all.length === 3 && beside.every((page) => all.includes(page))) return pages;
  return { current, all: inOrder([current, ...beside]) };
}
