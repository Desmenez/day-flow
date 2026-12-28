import {
  addDays,
  addMinutes,
  daysBetween,
  minutesBetween,
  toInstant,
  toWallTime,
} from './wall-time';

const iso = (wall: string, timeZone: string) => toInstant(wall, timeZone).toISOString();

it.each([
  ['Asia/Bangkok', '2026-12-29T00:00', '2026-12-28T17:00:00.000Z'],
  ['Asia/Kathmandu', '2026-12-29T18:00', '2026-12-29T12:15:00.000Z'],
  ['America/New_York', '2026-07-01T18:00', '2026-07-01T22:00:00.000Z'],
  ['America/New_York', '2026-12-01T18:00', '2026-12-01T23:00:00.000Z'],
  ['Pacific/Kiritimati', '2027-01-01T00:00', '2026-12-31T10:00:00.000Z'],
  ['UTC', '2026-12-29T18:00', '2026-12-29T18:00:00.000Z'],
])('converts both ways in %s', (timeZone, wall, instant) => {
  expect(iso(wall, timeZone)).toBe(instant);
  expect(toWallTime(new Date(instant), timeZone)).toBe(wall);
});

it('moves a time skipped by daylight saving forward', () => {
  expect(iso('2026-03-08T02:30', 'America/New_York')).toBe('2026-03-08T07:30:00.000Z');
  expect(toWallTime(new Date('2026-03-08T07:30:00Z'), 'America/New_York')).toBe('2026-03-08T03:30');
});

it('uses the first of a time that happens twice', () => {
  expect(iso('2026-11-01T01:30', 'America/New_York')).toBe('2026-11-01T05:30:00.000Z');
  expect(iso('2026-10-25T02:30', 'Europe/Berlin')).toBe('2026-10-25T00:30:00.000Z');
});

it('is right on both sides of a clock change', () => {
  expect(iso('2026-03-08T01:59', 'America/New_York')).toBe('2026-03-08T06:59:00.000Z');
  expect(iso('2026-03-08T03:00', 'America/New_York')).toBe('2026-03-08T07:00:00.000Z');
  // Lord Howe Island changes by half an hour.
  expect(iso('2026-10-04T02:15', 'Australia/Lord_Howe')).toBe('2026-10-03T15:45:00.000Z');
});

it('adds and compares across midnight, months and years', () => {
  expect(addMinutes('2026-12-31T23:30', 60)).toBe('2027-01-01T00:30');
  expect(addDays('2028-02-28T08:00', 1)).toBe('2028-02-29T08:00');
  expect(minutesBetween('2026-12-31T23:30', '2027-01-01T00:30')).toBe(60);
  expect(daysBetween('2026-12-31T23:59', '2027-01-01T00:00')).toBe(1);
  expect(daysBetween('2027-01-01T00:00', '2026-12-31T23:59')).toBe(-1);
});
