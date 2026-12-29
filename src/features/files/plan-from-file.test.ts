import { planFromFile } from './plan-from-file';

const ZONE = 'Asia/Bangkok';
const now = new Date('2026-12-29T10:10:00Z'); // 17:10 in Bangkok
const plan = { start: '2026-12-30T18:00', end: '2026-12-30T19:30', timeZone: ZONE };

it('keeps a time that is still to come', () => {
  expect(planFromFile({ plan, reminder: 30, repeat: null }, now, ZONE)).toEqual({
    choice: { plan, reminder: 30, repeat: null },
    hasPassed: false,
  });
});

it('keeps what the file says about an event', () => {
  const read = { plan, reminder: 30, repeat: null, isEvent: true };
  expect(planFromFile(read, now, ZONE).choice.isEvent).toBe(true);
});

it('keeps the moment in another time zone', () => {
  const { choice } = planFromFile({ plan, reminder: null, repeat: null }, now, 'Asia/Tokyo');
  expect(choice.plan).toEqual({
    start: '2026-12-30T20:00',
    end: '2026-12-30T21:30',
    timeZone: 'Asia/Tokyo',
  });
});

it('suggests a new time of the same length when it has passed', () => {
  const past = { start: '2026-12-01T18:00', end: '2026-12-01T19:30', timeZone: ZONE };
  expect(planFromFile({ plan: past, reminder: 10, repeat: null }, now, ZONE)).toEqual({
    choice: {
      plan: { start: '2026-12-29T17:30', end: '2026-12-29T19:00', timeZone: ZONE },
      reminder: 10,
      repeat: null,
    },
    hasPassed: true,
  });
});

it('goes to the next date of a repeat, in step and in its own zone', () => {
  const past = { start: '2026-12-02T18:00', end: '2026-12-02T18:30', timeZone: ZONE };
  const repeat = {
    pattern: { unit: 'week' as const, interval: 2, weekdays: [3 as const] },
    endDate: null,
  };
  const { choice } = planFromFile({ plan: past, reminder: 10, repeat }, now, 'Asia/Tokyo');
  expect(choice.plan).toEqual({
    start: '2026-12-30T18:00',
    end: '2026-12-30T18:30',
    timeZone: ZONE,
  });
  expect(choice.repeat).toBe(repeat);
});

it('suggests the next half hour without a time', () => {
  const { choice } = planFromFile({ plan: null, reminder: null, repeat: null }, now, ZONE);
  expect(choice).toMatchObject({ plan: { start: '2026-12-29T17:30' }, reminder: 10 });
});
