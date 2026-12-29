import type { ActivitySummary } from '@/db/repositories/activity-repository';

import {
  barsOf,
  countOf,
  dayOfLong,
  freeTimes,
  groupByDate,
  hasName,
  isOnDate,
  isSamePeriod,
  layoutDay,
  monthWeeks,
  slotAt,
  step,
  toCalendarItems,
  visibleDates,
  weekOf,
} from './calendar';

const SUNDAY = 1;
const MONDAY = 2;
const day = '2026-12-29';

const activity = (
  id: string,
  start: string,
  end: string,
  { status = 'planned', timeZone = 'Asia/Bangkok', isEvent = false } = {},
) =>
  ({
    id,
    status,
    isEvent,
    plannedStart: start.includes('T') ? start : `${day}T${start}`,
    plannedEnd: end.includes('T') ? end : `${day}T${end}`,
    plannedTimeZone: timeZone,
  }) as ActivitySummary;

const items = (activities: ActivitySummary[], timeZone = 'Asia/Bangkok') =>
  toCalendarItems(activities, timeZone);
const overlapping = (activities: ActivitySummary[]) =>
  items(activities).flatMap((item) => (item.overlaps ? [item.activity.id] : []));

describe('dates', () => {
  it.each([
    [MONDAY, '2026-12-28', '2027-01-03'],
    [SUNDAY, '2026-12-27', '2027-01-02'],
    [7, '2026-12-26', '2027-01-01'],
  ])('starts the week on day %s', (firstWeekday, first, last) => {
    const week = weekOf(day, firstWeekday);
    expect([week.length, week[0], week[6]]).toEqual([7, first, last]);
    expect(weekOf(first, firstWeekday)).toEqual(week);
    expect(weekOf(last, firstWeekday)).toEqual(week);
  });

  it.each([
    ['2026-12-29', MONDAY, 5, '2026-11-30', '2027-01-03'],
    ['2026-02-10', SUNDAY, 4, '2026-02-01', '2026-02-28'],
    ['2026-08-01', MONDAY, 6, '2026-07-27', '2026-09-06'],
  ])('shows the whole weeks of the month of %s', (date, firstWeekday, count, first, last) => {
    expect(monthWeeks(date, firstWeekday)).toHaveLength(count);
    expect(visibleDates('month', date, firstWeekday)).toEqual([first, last]);
  });

  it('moves to the start of the next day, week or month', () => {
    expect(step('day', '2026-12-31', 1, MONDAY)).toBe('2027-01-01');
    expect(step('day', '2027-01-01', -1, MONDAY)).toBe('2026-12-31');
    expect(step('week', '2027-01-03', -1, MONDAY)).toBe('2026-12-21');
    expect(step('week', '2026-12-30', 1, SUNDAY)).toBe('2027-01-03');
    expect(step('month', '2026-12-29', 1, MONDAY)).toBe('2027-01-01');
    expect(step('month', '2027-01-31', 1, MONDAY)).toBe('2027-02-01');
    expect(step('month', '2027-01-15', -1, MONDAY)).toBe('2026-12-01');
  });

  it('knows whether two dates are shown together', () => {
    expect(isSamePeriod('day', day, day, MONDAY)).toBe(true);
    expect(isSamePeriod('week', '2027-01-03', day, MONDAY)).toBe(true);
    expect(isSamePeriod('week', '2027-01-03', day, SUNDAY)).toBe(false);
    expect(isSamePeriod('month', '2026-12-01', day, MONDAY)).toBe(true);
    expect(isSamePeriod('month', '2027-01-01', day, MONDAY)).toBe(false);
  });
});

describe('overlaps', () => {
  it('needs shared time, not just touching ends', () => {
    expect(
      overlapping([
        activity('a', '09:00', '10:00'),
        activity('b', '10:00', '11:00'),
        activity('c', '10:59', '12:00'),
      ]),
    ).toEqual(['b', 'c']);
  });

  it('ignores finished and skipped activities', () => {
    expect(
      overlapping([
        activity('done', '09:00', '10:00', { status: 'completed' }),
        activity('skipped', '09:00', '10:00', { status: 'skipped' }),
        activity('a', '09:00', '10:00'),
      ]),
    ).toEqual([]);
    expect(
      overlapping([
        activity('a', '09:00', '10:00', { status: 'in_progress' }),
        activity('b', '09:30', '09:40'),
      ]),
    ).toEqual(['a', 'b']);
  });

  it('compares moments, not clock times', () => {
    const tokyo = { timeZone: 'Asia/Tokyo' };
    expect(
      overlapping([activity('a', '18:00', '19:00'), activity('b', '18:00', '19:00', tokyo)]),
    ).toEqual([]);
    expect(
      overlapping([activity('a', '18:00', '19:00'), activity('b', '20:30', '21:30', tokyo)]),
    ).toEqual(['a', 'b']);
  });
});

it('puts each activity on the date it starts, in the time zone of the phone', () => {
  const activities = [
    activity('overnight', '23:30', '2026-12-30T01:00'),
    activity('morning', '08:00', '09:00'),
    activity('never planned', '08:00', '09:00', { timeZone: '' }),
  ];
  const dates = (timeZone: string) =>
    [...groupByDate(items(activities, timeZone), [day, '2026-12-30', '2026-12-31'])].map(
      ([date, group]) => [date, ...group.map((item) => item.activity.id)],
    );
  expect(dates('Asia/Bangkok')).toEqual([
    [day, 'morning', 'overnight'],
    ['2026-12-30'],
    ['2026-12-31'],
  ]);
  expect(dates('Asia/Tokyo')).toEqual([
    [day, 'morning'],
    ['2026-12-30', 'overnight'],
    ['2026-12-31'],
  ]);
});

describe('the day timeline', () => {
  const layout = (activities: ActivitySummary[], date = day) => {
    const { blocks, more } = layoutDay(items(activities), date, 30);
    return {
      blocks: blocks.map(({ item, top, bottom, lane, lanes }) => [
        item.activity.id,
        top,
        bottom,
        `${lane + 1}/${lanes}`,
      ]),
      more: more.map(({ top, bottom, items: hidden }) => [top, bottom, hidden.length]),
    };
  };

  it('gives activities that touch the full width', () => {
    expect(layout([activity('a', '09:00', '10:00'), activity('b', '10:00', '11:30')])).toEqual({
      blocks: [
        ['a', 540, 600, '1/1'],
        ['b', 600, 690, '1/1'],
      ],
      more: [],
    });
  });

  it('puts overlapping activities side by side, and reuses a free place', () => {
    expect(
      layout([
        activity('long', '09:00', '12:00'),
        activity('early', '09:00', '10:00'),
        activity('late', '10:30', '11:30'),
      ]).blocks,
    ).toEqual([
      ['long', 540, 720, '1/2'],
      ['early', 540, 600, '2/2'],
      ['late', 630, 690, '2/2'],
    ]);
  });

  it('counts those without room, and gives finished ones room last', () => {
    expect(
      layout([
        activity('done', '09:00', '10:00', { status: 'completed' }),
        activity('a', '09:00', '10:00'),
        activity('b', '09:15', '10:00'),
        activity('c', '09:20', '10:00'),
        activity('after', '10:00', '11:00'),
      ]),
    ).toEqual({
      blocks: [
        ['a', 540, 600, '1/2'],
        ['b', 555, 600, '2/2'],
        ['after', 600, 660, '1/1'],
      ],
      more: [[540, 600, 2]],
    });
  });

  it('splits an activity at midnight', () => {
    const late = [activity('late', '23:00', '2026-12-30T01:00')];
    expect(layout(late).blocks).toEqual([['late', 1380, 1440, '1/1']]);
    expect(layout(late, '2026-12-30').blocks).toEqual([['late', 0, 60, '1/1']]);
    const edges = (date: string) =>
      layoutDay(items(late), date, 30).blocks.map((block) => [block.isFromBefore, block.isToNext]);
    expect([...edges(day), ...edges('2026-12-30')]).toEqual([
      [false, true],
      [true, false],
    ]);
    expect(layout(late, '2026-12-28').blocks).toEqual([]);
    expect(layout(late, '2026-12-31').blocks).toEqual([]);
    const untilMidnight = [activity('until', '23:00', '2026-12-30T00:00')];
    expect(layout(untilMidnight, '2026-12-30').blocks).toEqual([]);
  });

  it('draws short activities tall enough to tap, without calling them overlapping', () => {
    const short = [activity('a', '09:00', '09:10'), activity('b', '09:10', '09:20')];
    expect(layout(short).blocks).toEqual([
      ['a', 540, 570, '1/2'],
      ['b', 550, 580, '2/2'],
    ]);
    expect(overlapping(short)).toEqual([]);
    expect(layout([activity('last', '23:50', '23:55')]).blocks).toEqual([
      ['last', 1410, 1440, '1/1'],
    ]);
  });

  it('keeps a height when the clocks go back during an activity', () => {
    const timeZone = 'America/New_York';
    // 01:30 before the change to 01:15 after it, planned in UTC.
    const [item] = toCalendarItems(
      [activity('a', '2026-11-01T05:30', '2026-11-01T06:15', { timeZone: 'UTC' })],
      timeZone,
    );
    if (!item) throw new Error('Missing test data');
    expect([item.start, item.end]).toEqual(['2026-11-01T01:30', '2026-11-01T01:15']);
    expect(layoutDay([item], '2026-11-01', 30).blocks).toMatchObject([{ top: 90, bottom: 120 }]);
  });
});

it('finds the half hour that was tapped, unless it has passed', () => {
  const now = `${day}T14:10`;
  expect(slotAt(day, 14 * 60 + 45, now)).toBe(`${day}T14:30`);
  expect(slotAt(day, 14 * 60 + 5, now)).toBe(`${day}T14:00`);
  expect(slotAt(day, 13 * 60 + 59, now)).toBeUndefined();
  expect(slotAt('2026-12-30', 1440, now)).toBe('2026-12-30T23:30');
  expect(slotAt('2026-12-28', 1439, now)).toBeUndefined();
});

describe('an activity of several days', () => {
  const trip = activity('trip', '2026-12-30T08:00', '2027-01-01T18:00');
  const week = weekOf(day, MONDAY);
  const find = (activities: ActivitySummary[], id: string) => {
    const item = items(activities).find((one) => one.activity.id === id);
    if (!item) throw new Error('Missing test data');
    return item;
  };

  it('is on each of its days, and never on the timeline', () => {
    const item = find([trip], 'trip');
    expect(week.map((date) => isOnDate(item, date))).toEqual([
      false,
      false,
      true,
      true,
      true,
      false,
      false,
    ]);
    expect(dayOfLong(item, '2026-12-31')).toEqual({ day: 2, days: 3 });
    expect(layoutDay([item], '2026-12-31', 30).blocks).toEqual([]);
  });

  it("isn't on a day that it only touches at midnight", () => {
    const until = find([activity('until', '2026-12-30T00:00', '2027-01-01T00:00')], 'until');
    expect(isOnDate(until, '2026-12-31')).toBe(true);
    expect(isOnDate(until, '2027-01-01')).toBe(false);
    expect(dayOfLong(until, '2026-12-30')).toEqual({ day: 1, days: 2 });
  });

  it('only overlaps others that are as long', () => {
    const inside = activity('inside', '2026-12-31T09:00', '2026-12-31T10:00');
    const other = activity('other', '2027-01-01T12:00', '2027-01-03T12:00');
    expect(overlapping([trip, inside])).toEqual([]);
    expect(overlapping([trip, inside, other])).toEqual(['trip', 'other']);
  });

  it('is a bar in each week, and gets its own lane beside another', () => {
    const all = items([
      activity('before', '2026-12-20T08:00', '2026-12-30T07:00'),
      trip,
      activity('after', '2027-01-02T08:00', '2027-01-05T08:00'),
      activity('short', '09:00', '10:00'),
    ]);
    const bars = barsOf(all, week).map((bar) => [
      bar.item.activity.id,
      bar.first,
      bar.last,
      bar.lane,
      bar.isFromBefore,
      bar.isToNext,
    ]);
    expect(bars).toEqual([
      ['before', 0, 2, 0, true, false],
      ['trip', 2, 4, 1, false, false],
      ['after', 5, 6, 0, false, true],
    ]);
  });
});

it('has a bar for each event of a month too, with trips above them', () => {
  const event = (id: string, date: string) =>
    activity(id, `${date}T18:00`, `${date}T19:00`, { isEvent: true });
  const all = items([
    event('dinner', '2026-12-29'),
    activity('run', '07:00', '08:00'),
    event('party', '2026-12-31'),
    activity('trip', '2026-12-31T20:00', '2027-01-02T12:00'),
    event('late', '2027-01-03'),
  ]);
  const bars = barsOf(all, weekOf(day, MONDAY), hasName);
  expect(bars.map(({ item, first, last, lane }) => [item.activity.id, first, last, lane])).toEqual([
    ['trip', 3, 5, 0],
    ['dinner', 1, 1, 0],
    ['party', 3, 3, 1],
    ['late', 6, 6, 0],
  ]);
});

it('counts what is planned and done, without what was skipped', () => {
  const all = items([
    activity('a', '09:00', '10:00'),
    activity('b', '09:00', '10:00', { status: 'completed' }),
    activity('c', '09:00', '10:00', { status: 'skipped' }),
  ]);
  expect(countOf(all)).toEqual({ total: 2, done: 1 });
});

it('finds the free times between activities that are still to come', () => {
  const blocks = [
    { top: 600, bottom: 660 },
    { top: 540, bottom: 700 },
    { top: 740, bottom: 800 },
    { top: 820, bottom: 830 },
    { top: 1200, bottom: 1260 },
  ];
  // From 11:45, a quarter after the longest of the first two ends. 20 minutes or 6 hours aren't one.
  expect(freeTimes(blocks, '2026-12-30', `${day}T14:10`)).toEqual([{ start: 705, end: 740 }]);
  expect(freeTimes(blocks, day, `${day}T12:01`)).toEqual([]);
  expect(freeTimes([], day, `${day}T12:01`)).toEqual([]);
});
