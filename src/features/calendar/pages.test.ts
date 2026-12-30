import type { CalendarView } from './calendar';
import { beginPages, isAwayFromToday, nextDate, turnTo, withNeighbours, type Pages } from './pages';

const MONDAY = 2;
const calendar = { today: '2026-12-30', firstWeekday: MONDAY };

const open = (view: CalendarView, date: string) =>
  withNeighbours(beginPages({ view, date }, MONDAY), calendar);
const lie = ({ all }: Pages) => all.map(({ view, date, place }) => `${place} ${view} ${date}`);

describe('nextDate', () => {
  it('opens a week or month on today if it has it', () => {
    expect(nextDate({ view: 'week', date: '2026-12-23' }, 1, calendar)).toBe('2026-12-30');
    expect(nextDate({ view: 'month', date: '2027-01-01' }, -1, calendar)).toBe('2026-12-30');
    expect(nextDate({ view: 'month', date: '2026-12-30' }, 1, calendar)).toBe('2027-01-01');
  });
});

describe('isAwayFromToday', () => {
  it('is not away on another day of the same week, but on another day of the month', () => {
    expect(isAwayFromToday({ view: 'week', date: '2026-12-28' }, calendar)).toBe(false);
    expect(isAwayFromToday({ view: 'month', date: '2026-12-28' }, calendar)).toBe(true);
    expect(isAwayFromToday({ view: 'day', date: '2026-12-30' }, calendar)).toBe(false);
  });
});

describe('the pages of the calendar', () => {
  it('has the day before and after ready', () => {
    expect(lie(open('day', '2026-12-30'))).toEqual([
      '-1 day 2026-12-29',
      '0 day 2026-12-30',
      '1 day 2026-12-31',
    ]);
  });

  it('turns to a page that is ready without making it again', () => {
    const before = open('day', '2026-12-30');
    const after = turnTo(before, { view: 'day', date: '2026-12-31' }, MONDAY);
    expect(after.current.place).toBe(1);
    expect(lie(after)).toEqual(lie(before));
    expect(lie(withNeighbours(after, calendar))).toEqual([
      '0 day 2026-12-30',
      '1 day 2026-12-31',
      '2 day 2027-01-01',
    ]);
  });

  it('puts a date that is far away right beside the last one', () => {
    const before = open('day', '2026-12-30');
    const after = turnTo(before, { view: 'day', date: '2026-10-01' }, MONDAY);
    expect(lie(after)).toEqual(['-1 day 2026-10-01', '0 day 2026-12-30', '1 day 2026-12-31']);
  });

  it('goes to the right for a view that shows more, and back to the left', () => {
    const day = open('day', '2026-12-30');
    const month = turnTo(day, { view: 'month', date: '2026-12-30' }, MONDAY);
    expect(month.current.place).toBe(1);
    const week = turnTo(month, { view: 'week', date: '2026-12-30' }, MONDAY);
    expect(week.current.place).toBe(0);
    expect(lie(withNeighbours(week, calendar))).toEqual([
      '-1 week 2026-12-21',
      '0 week 2026-12-30',
      '1 week 2027-01-04',
    ]);
  });

  it('stays on the page for another day of the same month', () => {
    const before = open('month', '2026-12-30');
    const after = turnTo(before, { view: 'month', date: '2026-12-05' }, MONDAY);
    expect(after.current).toEqual({ ...before.current, date: '2026-12-05' });
    expect(after.all).toContain(after.current);
  });

  it('gives the same pages back if nothing changed', () => {
    const pages = open('week', '2026-12-30');
    expect(turnTo(pages, { view: 'week', date: '2026-12-30' }, MONDAY)).toBe(pages);
    expect(withNeighbours(pages, calendar)).toBe(pages);
  });
});
