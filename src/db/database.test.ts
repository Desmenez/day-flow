import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';

import { createTestDatabase } from '@/test/test-database';

import { migrateDatabase } from './migrate';
import migrations from './migrations/migrations';
import { createSettingsRepository } from './repositories/settings-repository';
import { appSettings } from './schema';
import { runInTransaction } from './transaction';
import type { Database } from './types';

const setting = (key: string) => ({ key, value: 'x', updatedAt: new Date(0) });

let db: Database;

beforeEach(async () => {
  db = createTestDatabase();
  await migrateDatabase(db);
});

describe('migrateDatabase', () => {
  const appliedMigrations = () => db.all(sql`SELECT * FROM __drizzle_migrations`).length;

  it('does not reapply migrations or lose data on the next launch', async () => {
    db.insert(appSettings).values(setting('kept')).run();
    const before = appliedMigrations();

    await migrateDatabase(db);

    expect(before).toBeGreaterThan(0);
    expect(appliedMigrations()).toBe(before);
    expect(db.select().from(appSettings).all()).toHaveLength(1);
  });

  it('upgrades a database from the first release without losing settings', async () => {
    const old = createTestDatabase();
    const { journal } = migrations;
    const firstRelease = { ...journal, entries: journal.entries.slice(0, 1) };
    await migrate(old, { ...migrations, journal: firstRelease });
    createSettingsRepository(old).setThemePreference('dark');

    await migrateDatabase(old);

    expect(createSettingsRepository(old).getThemePreference()).toBe('dark');
    expect(old.all(sql`SELECT * FROM categories`)).toHaveLength(10);
  });

  it('leaves foreign keys enforced', () => {
    expect(db.get(sql`PRAGMA foreign_keys`)).toEqual({ foreign_keys: 1 });
  });
});

describe('settings repository', () => {
  it('defaults to the system theme', () => {
    expect(createSettingsRepository(db).getThemePreference()).toBe('system');
  });

  it('keeps only the latest choice', () => {
    const settings = createSettingsRepository(db);
    settings.setThemePreference('dark');
    settings.setThemePreference('light');

    expect(createSettingsRepository(db).getThemePreference()).toBe('light');
    expect(db.select().from(appSettings).all()).toHaveLength(1);
  });

  it('ignores a stored value it does not recognise', () => {
    db.insert(appSettings)
      .values({ ...setting('theme'), value: 'sepia' })
      .run();
    expect(createSettingsRepository(db).getThemePreference()).toBe('system');
  });
});

describe('runInTransaction', () => {
  const count = () => db.select().from(appSettings).all().length;

  it('commits every write and returns the result', () => {
    const result = runInTransaction(db, (tx) => {
      tx.insert(appSettings).values(setting('a')).run();
      tx.insert(appSettings).values(setting('b')).run();
      return 'done';
    });

    expect(result).toBe('done');
    expect(count()).toBe(2);
  });

  it('rolls back every write when one fails', () => {
    expect(() =>
      runInTransaction(db, (tx) => {
        tx.insert(appSettings).values(setting('a')).run();
        tx.insert(appSettings).values(setting('a')).run();
      }),
    ).toThrow();
    expect(count()).toBe(0);
  });

  it('rejects an async callback and rolls back what it wrote', () => {
    expect(() =>
      // @ts-expect-error async callbacks are also a type error
      runInTransaction(db, async (tx) => {
        tx.insert(appSettings).values(setting('a')).run();
      }),
    ).toThrow('must be synchronous');
    expect(count()).toBe(0);
  });
});
