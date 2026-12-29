import type { CalendarItem } from './calendar';
import { datesOnPage, markOf, pageOf, WEEK_PAGES } from './week-pages';

const monday = '2026-12-28';

it('finds the page of a date and the dates on it', () => {
  const week = ['28', '29', '30', '31'].map((day) => `2026-12-${day}`);
  const dates = [...week, '2027-01-01', '2027-01-02', '2027-01-03'];
  const page = pageOf('2026-12-29', monday);
  expect(datesOnPage(page, monday)).toEqual(dates);
  for (const date of dates) expect(pageOf(date, monday)).toBe(page);
  expect(pageOf('2026-12-27', monday)).toBe(page - 1);
  expect(pageOf('2027-01-04', monday)).toBe(page + 1);
  expect(datesOnPage(page + 52, monday)[0]).toBe('2027-12-27');
});

it('uses the nearest page for a date far away', () => {
  expect(pageOf('2000-01-01', monday)).toBe(0);
  expect(pageOf('2100-01-01', monday)).toBe(WEEK_PAGES.length - 1);
});

it('marks what is left on a day, or that all of it is done', () => {
  const items = (...statuses: string[]) =>
    statuses.map((status) => ({ activity: { status } }) as CalendarItem);
  expect(markOf([])).toEqual({ left: 0, isDone: false });
  expect(markOf(items('planned', 'in_progress', 'completed', 'skipped'))).toEqual({
    left: 2,
    isDone: false,
  });
  expect(markOf(items('completed', 'skipped'))).toEqual({ left: 0, isDone: true });
  const trip = { ...items('planned')[0], isLong: true } as CalendarItem;
  expect(markOf([trip])).toEqual({ left: 1, isDone: false });
  expect(markOf([trip, ...items('completed')])).toEqual({ left: 0, isDone: true });
  expect(markOf(items('skipped'))).toEqual({ left: 0, isDone: false });
});
