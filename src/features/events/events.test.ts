import { daysOf, findNextEvent } from './events';

const timeZone = 'Asia/Bangkok';
const event = (start: string, end: string, zone = timeZone) => ({
  plannedStart: start,
  plannedEnd: end,
  plannedTimeZone: zone,
});
const today = '2026-12-29';

it('counts the days until an event, by the clock of the phone', () => {
  const trip = event('2027-01-26T08:00', '2027-01-30T00:00');
  // It ends at midnight, so it isn't on the 30th.
  expect(daysOf(trip, today, timeZone)).toMatchObject({
    first: '2027-01-26',
    last: '2027-01-29',
    daysUntil: 28,
  });
  const call = event('2026-12-30T01:00', '2026-12-30T02:00', 'Asia/Tokyo');
  expect(daysOf(call, today, timeZone)).toMatchObject({ first: today, daysUntil: 0 });
});

it('finds the first event after today', () => {
  const [now, tonight, tomorrow, later] = [
    event('2026-12-27T08:00', '2027-01-02T08:00'),
    event('2026-12-29T20:00', '2026-12-29T21:00'),
    event('2026-12-30T00:00', '2026-12-30T01:00'),
    event('2027-01-08T19:00', '2027-01-08T21:00'),
  ];
  expect(findNextEvent([now, tonight, tomorrow, later], today, timeZone)).toBe(tomorrow);
  expect(findNextEvent([now, tonight], today, timeZone)).toBeUndefined();
});
