import { createTestDatabase } from '@/test/test-database';

import { migrateDatabase } from '../migrate';
import { miniAppEntries } from '../schema';
import type { Database } from '../types';
import { createActivityRepository, type ActivityRepository } from './activity-repository';
import { createMiniAppEntryRepository, type MiniAppEntryRepository } from './mini-app-entries';
import { occurrenceId, readOccurrenceId, type Repeat } from './occurrences';

let db: Database;
let activities: ActivityRepository;
let entries: MiniAppEntryRepository;

const own = { title: 'Shake', categoryId: 'other', markdown: '' };
const plan = { start: '2026-12-29T07:00', end: '2026-12-29T07:20', timeZone: 'Asia/Bangkok' };
const daily: Repeat = { pattern: { unit: 'day', interval: 1 }, endDate: null } as Repeat;

beforeEach(async () => {
  db = createTestDatabase();
  await migrateDatabase(db);
  let id = 0;
  activities = createActivityRepository(db, { createId: () => `id-${++id}`, readChecks: () => [] });
  entries = createMiniAppEntryRepository(db);
});

const find = (id: string, miniApp: string) => entries.find(id, miniApp)?.data;
const countAll = () => db.select().from(miniAppEntries).all().length;
function addDaily() {
  const first = activities.scheduleOwn(own, [], plan, null, daily);
  const seriesId = readOccurrenceId(first)?.seriesId ?? '';
  return { seriesId, on: (day: number) => occurrenceId(seriesId, `2026-12-${day}`) };
}

it('keeps the last entries of each mini app', () => {
  const id = activities.scheduleOwn(own, [], plan, null);
  entries.save(id, 'a', '1');
  entries.save(id, 'a', '2');
  entries.save(id, 'b', '3');
  expect([find(id, 'a'), find(id, 'b'), find(id, 'c')]).toEqual(['2', '3', undefined]);
});

it('starts a date of a repeat with the entries of the date before, and keeps each date', () => {
  const { on } = addDaily();
  entries.save(on(29), 'a', 'Tuesday');
  entries.save(on(31), 'a', 'Thursday');
  expect(entries.find(on(30), 'a')).toEqual({ data: 'Tuesday', isInherited: true });
  expect(entries.find(on(29), 'a')?.isInherited).toBe(false);
  expect(find(on(29), 'a')).toBe('Tuesday');
  entries.save(on(30), 'a', 'Wednesday');
  expect(find(on(31), 'a')).toBe('Thursday');
  // The date still follows the repeat.
  expect(activities.get(on(30))?.hasRow).toBe(false);
});

it('moves the entries when an activity is made to repeat', () => {
  const id = activities.scheduleOwn(own, [], plan, null);
  entries.save(id, 'a', '1');
  const first = activities.startRepeating(id, plan, null, daily);
  expect(find(first, 'a')).toBe('1');
  expect(countAll()).toBe(1);
});

it('deletes the entries with their activity', () => {
  const id = activities.scheduleOwn(own, [], plan, null);
  entries.save(id, 'a', '1');
  activities.delete(id);
  // The screen can still save a moment later.
  entries.save(id, 'a', '2');
  expect(countAll()).toBe(0);
});

it('deletes one date of a repeat without those of others', () => {
  const { on } = addDaily();
  entries.save(on(29), 'a', '1');
  entries.save(on(30), 'a', '2');
  activities.delete(on(30));
  expect(find(on(31), 'a')).toBe('1');
});

it('keeps the entries of finished dates when a repeat is deleted', () => {
  const { seriesId, on } = addDaily();
  activities.startPlanned(on(29));
  activities.complete(on(29));
  entries.save(on(29), 'a', '1');
  entries.save(on(31), 'a', '2');
  activities.deleteSeriesFrom(seriesId, '2026-12-29', on(30));
  expect(find(on(29), 'a')).toBe('1');
  expect(countAll()).toBe(1);
  activities.delete(on(29));
  expect(countAll()).toBe(0);
});

it('keeps what a date shows when the repeat stops there', () => {
  const { on } = addDaily();
  entries.save(on(29), 'a', '1');
  activities.stopRepeating(
    on(30),
    { ...plan, start: '2026-12-30T07:00', end: '2026-12-30T07:20' },
    null,
  );
  expect(find(on(30), 'a')).toBe('1');
});
