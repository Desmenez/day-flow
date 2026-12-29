import { sql } from 'drizzle-orm';

import { listPhotoIds } from '@/features/markdown/photo-text';
import { openTestDatabase } from '@/test/test-database';

import { checkCopy, withoutWriteAheadLog } from '../database-copy';
import { migrateDatabase } from '../migrate';
import { createPhotoRepository } from './photo-repository';

const idOf = (digit: number) => String(digit).repeat(16);
const DAY = 24 * 60 * 60_000;

async function setUp() {
  const { db, serialize } = openTestDatabase();
  await migrateDatabase(db);
  let time = new Date('2026-12-29T00:00:00Z').getTime();
  const repository = createPhotoRepository(db, {
    readPhotoIds: listPhotoIds,
    now: () => new Date(time),
  });
  const add = (digit: number) =>
    repository.add({ id: idOf(digit), data: new Uint8Array([digit, 0, 255]), width: 4, height: 3 });
  return { db, serialize, repository, add, wait: (ms: number) => (time += ms) };
}

it('keeps the exact picture and its size', async () => {
  const { repository, add } = await setUp();
  add(1);
  expect(repository.find(idOf(1))).toEqual({ width: 4, height: 3, size: 3 });
  expect([...(repository.readData(idOf(1)) ?? [])]).toEqual([1, 0, 255]);
  expect(repository.find(idOf(2))).toBeUndefined();
  expect(repository.readData(idOf(2))).toBeUndefined();
});

it('removes only pictures that no plan, repeat, template or history has', async () => {
  const { db, repository, add, wait } = await setUp();
  [1, 2, 3, 4, 5].forEach(add);
  const text = (digit: number) => `![](photo:${idOf(digit)})\n\nText`;
  // A finished activity still shows its pictures.
  db.run(sql`INSERT INTO activities (id, template_revision, title, description, category_id,
      markdown, status, created_at, updated_at)
    VALUES ('a', 0, 'A', '', 'cooking', ${text(1)}, 'completed', 1, 1)`);
  db.run(sql`INSERT INTO activity_templates (id, title, category_id, markdown, created_at,
      updated_at) VALUES ('t', 'T', 'cooking', ${`- [ ] ![](photo:${idOf(2)}) Oats`}, 1, 1)`);
  db.run(sql`INSERT INTO recurrence_series (id, created_at) VALUES ('s', 1)`);
  db.run(sql`INSERT INTO recurrence_parts (id, series_id, start_date, rule, start_time,
      length_minutes, time_zone, template_revision, title, description, category_id, markdown,
      created_at, updated_at)
    VALUES ('p', 's', '2026-12-29', 'FREQ=DAILY', '07:00', 15, 'Asia/Bangkok', 0, 'P', '',
      'cooking', ${text(3)}, 1, 1)`);

  expect(repository.removeUnused()).toEqual([]);
  wait(DAY + 1);
  // Chosen again just now, so it can be in a plan that isn't saved yet.
  add(4);
  expect(repository.removeUnused()).toEqual([idOf(5)]);
  expect([1, 2, 3, 4].every((digit) => repository.find(idOf(digit)))).toBe(true);
  expect(repository.find(idOf(5))).toBeUndefined();
});

it('is in a copy of the database', async () => {
  const { serialize, add } = await setUp();
  add(7);
  const bytes = withoutWriteAheadLog(serialize());
  if (!bytes) throw new Error('Not a database');
  const copy = openTestDatabase(bytes).db;
  expect(await checkCopy(copy)).toHaveProperty('summary');
  const opened = createPhotoRepository(copy, { readPhotoIds: listPhotoIds });
  expect([...(opened.readData(idOf(7)) ?? [])]).toEqual([7, 0, 255]);
});
