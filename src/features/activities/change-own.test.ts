import { migrateDatabase } from '@/db/migrate';
import {
  createActivityRepository,
  type ActivityRepository,
} from '@/db/repositories/activity-repository';
import { readOccurrenceId, type Repeat } from '@/db/repositories/occurrences';
import { runInTransaction } from '@/db/transaction';
import type { Database } from '@/db/types';
import { createTestDatabase } from '@/test/test-database';

import { changeOwnIn, changeTimeIn, type OwnChanges } from './change-own';
import type { PlanTarget } from './plan';

let db: Database;
let repository: ActivityRepository;
let dependencies: Parameters<typeof createActivityRepository>[1];

beforeEach(async () => {
  db = createTestDatabase();
  await migrateDatabase(db);
  let id = 0;
  dependencies = {
    createId: () => `id-${++id}`,
    readChecks: (markdown: string) =>
      [...markdown.matchAll(/- \[(.)\]/g)].map((match) => match[1] === 'x'),
  };
  repository = createActivityRepository(db, dependencies);
});

const old = { title: 'Run', categoryId: 'exercise', markdown: '- [ ] a\n- [ ] b' };
const content = { title: 'Walk', categoryId: 'health', markdown: '- [x] b\n- [ ] c' };
const daily: Repeat = { pattern: { unit: 'day', interval: 1 }, endDate: null };
const on = (day: number, start = '18:00', end = '19:00') => ({
  start: `2027-01-0${day}T${start}`,
  end: `2027-01-0${day}T${end}`,
  timeZone: 'Asia/Bangkok',
});
const choose = (day: number, repeat: Repeat | null = null) => ({
  plan: on(day, '07:00', '08:00'),
  reminder: 5,
  repeat,
});

const add = (repeat: Repeat | null = null) =>
  repository.scheduleOwn(old, [false, false], on(1), 10, repeat);

function change(id: string, target: PlanTarget, changes: OwnChanges): string {
  const activity = repository.get(id);
  if (!activity) throw new Error('Not found');
  return runInTransaction(db, (tx) =>
    changeOwnIn(createActivityRepository(tx, dependencies), activity, target, changes),
  );
}

it('changes the text and the time of one activity together', () => {
  const id = add();
  expect(change(id, 'activity', { content, choice: choose(2) })).toBe(id);
  expect(repository.get(id)).toMatchObject({
    ...content,
    plannedStart: '2027-01-02T07:00',
    reminderMinutes: 5,
  });
  expect(repository.listItems(id).map(({ checkedAt }) => checkedAt !== null)).toEqual([
    true,
    false,
  ]);
});

it('makes it repeat with the new text', () => {
  const first = change(add(), 'activity', { content, choice: choose(2, daily) });
  expect(repository.listParts()).toHaveLength(1);
  const { seriesId } = readOccurrenceId(first) ?? {};
  expect(repository.get(`${first.replace('2027-01-02', '2027-01-05')}`)).toMatchObject({
    ...content,
    seriesId,
    plannedStart: '2027-01-05T07:00',
  });
});

it('changes a repeat from a date on as one change', () => {
  const first = add(daily);
  const third = first.replace('2027-01-01', '2027-01-03');
  change(third, 'repeat', { content, choice: choose(3, daily) });
  const parts = repository.listParts();
  expect(parts).toHaveLength(2);
  expect(parts[0]).toMatchObject({ title: 'Run', startTime: '18:00', endDate: '2027-01-02' });
  expect(parts[1]).toMatchObject({ title: 'Walk', startTime: '07:00', startDate: '2027-01-03' });
});

it('changes only one date, and keeps the others', () => {
  const first = add(daily);
  const second = first.replace('2027-01-01', '2027-01-02');
  change(second, 'date', { content, choice: choose(4) });
  expect(repository.get(second)).toMatchObject({ ...content, plannedStart: '2027-01-04T07:00' });
  expect(repository.get(first)).toMatchObject({ title: 'Run', plannedStart: '2027-01-01T18:00' });
  expect(repository.listParts()).toHaveLength(1);
});

it('ends a repeat and keeps this date with the new text', () => {
  const first = add(daily);
  const third = first.replace('2027-01-01', '2027-01-03');
  change(third, 'repeat', { content, choice: choose(3) });
  expect(repository.get(third)).toMatchObject({ ...content, plannedStart: '2027-01-03T07:00' });
  expect(repository.get(first.replace('2027-01-01', '2027-01-04'))).toBeUndefined();
  expect(repository.listParts()[0]).toMatchObject({ title: 'Run', endDate: '2027-01-02' });
});

it('leaves out what the user did not change', () => {
  const id = add();
  change(id, 'activity', { choice: choose(2) });
  expect(repository.get(id)).toMatchObject({ ...old, plannedStart: '2027-01-02T07:00' });
  change(id, 'activity', { content });
  expect(repository.get(id)).toMatchObject({ ...content, plannedStart: '2027-01-02T07:00' });
});

it('saves nothing if one of the two fails', () => {
  const id = add();
  repository.startPlanned(id);
  expect(() => change(id, 'activity', { content, choice: choose(2) })).toThrow();
  expect(repository.get(id)).toMatchObject({ title: 'Run', plannedStart: '2027-01-01T18:00' });
});

describe('a repeat of which one has begun', () => {
  const noon = new Date('2027-01-03T12:00:00+07:00');
  const early = (repeat: Repeat = daily) =>
    repository.scheduleOwn(old, [false, false], on(1, '07:00', '08:00'), 10, repeat);
  const onDay = (first: string, day: number) => first.replace('2027-01-01', `2027-01-0${day}`);
  const startOf = (id: string) => repository.get(id)?.plannedStart;

  it('moves it too if the new time is still to come', () => {
    const first = early();
    const plan = on(3, '14:00', '15:00');
    changeTimeIn(repository, onDay(first, 3), 'repeat', { ...choose(3, daily), plan }, noon);
    expect(startOf(onDay(first, 2))).toBe('2027-01-02T07:00');
    expect(startOf(onDay(first, 3))).toBe('2027-01-03T14:00');
    expect(startOf(onDay(first, 4))).toBe('2027-01-04T14:00');
  });

  it('keeps it as it was if the new time is over', () => {
    const first = early();
    // The form gives the first time that isn't over.
    const plan = on(4, '09:00', '10:00');
    const third = onDay(first, 3);
    const id = changeTimeIn(repository, third, 'repeat', { ...choose(4, daily), plan }, noon);
    expect(id).toBe(onDay(first, 4));
    expect(startOf(third)).toBe('2027-01-03T07:00');
    expect(startOf(id)).toBe('2027-01-04T09:00');
    expect(startOf(onDay(first, 5))).toBe('2027-01-05T09:00');
  });

  it('gives its new text to the ones to come, with nothing ticked', () => {
    const first = early();
    const third = onDay(first, 3);
    repository.startPlanned(third);
    change(third, 'date', { content, alsoFrom: '2027-01-03' });
    expect(repository.get(third)).toMatchObject({ ...content, status: 'in_progress' });
    const fourth = repository.get(onDay(first, 4));
    expect(fourth).toMatchObject({ title: 'Walk', markdown: '- [ ] b\n- [ ] c' });
    expect(fourth?.hasRow).toBe(false);
    expect(repository.get(onDay(first, 2))).toMatchObject({ title: 'Run' });
  });
});
