import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';

import { createTestDatabase, openTestDatabase } from '@/test/test-database';

import { checkCopy, summarize, withoutWriteAheadLog } from './database-copy';
import { migrateDatabase } from './migrate';
import migrations from './migrations/migrations';
import { createMiniAppEntryRepository } from './repositories/mini-app-entries';

async function createFilled(releaseEntries = migrations.journal.entries.length) {
  const { db, serialize } = openTestDatabase();
  const entries = migrations.journal.entries.slice(0, releaseEntries);
  await migrate(db, { ...migrations, journal: { ...migrations.journal, entries } });
  db.run(sql`INSERT INTO activities (id, template_revision, title, description, category_id,
      markdown, status, created_at, updated_at)
    VALUES ('a', 1, 'แกง', '', 'cooking', ${'- [ ] x\r\n'}, 'in_progress', 1, 1)`);
  return { db, serialize };
}

const reopen = (bytes: Uint8Array) => {
  const prepared = withoutWriteAheadLog(bytes);
  if (!prepared) throw new Error('Not a database');
  return openTestDatabase(prepared).db;
};

describe('withoutWriteAheadLog', () => {
  it('marks a copy so that it can be opened from memory, and leaves the original', async () => {
    const bytes = (await createFilled()).serialize();
    bytes[18] = bytes[19] = 2;
    const prepared = withoutWriteAheadLog(bytes);
    expect([prepared?.[18], prepared?.[19]]).toEqual([1, 1]);
    expect(bytes[18]).toBe(2);
  });

  it.each([[''], ['# A recipe'], ['SQLite format']])('refuses a file that starts "%s"', (text) => {
    expect(withoutWriteAheadLog(new TextEncoder().encode(text))).toBeUndefined();
  });
});

describe('checkCopy', () => {
  it('accepts a copy and keeps every row', async () => {
    const original = await createFilled();
    const copy = reopen(original.serialize());
    expect(await checkCopy(copy)).toEqual({ summary: { templates: 0, activities: 1, repeats: 0 } });
    const rows = sql`SELECT * FROM activities`;
    expect(copy.all(rows)).toEqual(original.db.all(rows));
  });

  it('keeps what the user did in mini apps', async () => {
    const original = await createFilled();
    const data = JSON.stringify({ fields: { 'number|weight|1': '60.5' } });
    createMiniAppEntryRepository(original.db).save('a', 'shake', data);
    const copy = reopen(original.serialize());
    await checkCopy(copy);
    expect(createMiniAppEntryRepository(copy).find('a', 'shake')?.data).toBe(data);
  });

  it('upgrades a copy from M3', async () => {
    const copy = reopen((await createFilled(5)).serialize());
    expect(await checkCopy(copy)).toEqual({ summary: { templates: 0, activities: 1, repeats: 0 } });
    expect(copy.all(sql`SELECT * FROM __drizzle_migrations`)).toHaveLength(
      migrations.journal.entries.length,
    );
  });

  it('refuses a database from another app', async () => {
    const { db, serialize } = openTestDatabase();
    db.run(sql`CREATE TABLE notes (id text)`);
    expect(await checkCopy(reopen(serialize()))).toEqual({ problem: 'notACopy' });
  });

  it('refuses a copy from a newer version', async () => {
    const { db, serialize } = await createFilled();
    db.run(sql`INSERT INTO __drizzle_migrations (hash, created_at) VALUES ('x', 99999999999999)`);
    expect(await checkCopy(reopen(serialize()))).toEqual({ problem: 'newer' });
  });

  it('refuses a damaged copy', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const bytes = (await createFilled()).serialize();
    bytes.fill(0xff, 4096, bytes.length);
    expect(await checkCopy(reopen(bytes))).toEqual({ problem: 'damaged' });
  });
});

it('counts nothing in a new database', async () => {
  const db = createTestDatabase();
  await migrateDatabase(db);
  expect(summarize(db)).toEqual({ templates: 0, activities: 0, repeats: 0 });
});
