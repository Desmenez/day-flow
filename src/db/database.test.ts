import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';

import { createTestDatabase } from '@/test/test-database';

import { migrateDatabase } from './migrate';
import migrations from './migrations/migrations';
import { createActivityRepository } from './repositories/activity-repository';
import { createSettingsRepository } from './repositories/settings-repository';
import { createTemplateRepository } from './repositories/template-repository';
import { appSettings } from './schema';
import { runInTransaction } from './transaction';
import type { Database } from './types';

const setting = (key: string) => ({ key, value: 'x', updatedAt: new Date(0) });

let db: Database;

beforeEach(async () => {
  db = createTestDatabase();
  await migrateDatabase(db);
});

/** What later migrations add to a short activity from before repeats. */
const noRepeat = {
  series_id: null,
  occurrence_date: null,
  is_event: 0,
  is_alarm: 0,
  more_categories: '',
};

/** Written as an older release did, because the repository now expects the new column. */
function addOldTemplate(old: Database, id: string, title: string) {
  old.run(sql`INSERT INTO activity_templates
    (id, title, category_id, markdown, duration_minutes, created_at, updated_at)
    VALUES (${id}, ${title}, 'cooking', ${'- [ ] x\r\n'}, 30, 10, 10)`);
  old.run(sql`INSERT INTO tags (id, name, key) VALUES ('tag', 'a', 'a')`);
  old.run(sql`INSERT INTO template_tags (template_id, tag_id, position) VALUES (${id}, 'tag', 0)`);
}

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
    expect(old.all(sql`SELECT * FROM categories`)).toHaveLength(12);
  });

  it('upgrades an M1 database without changing templates or settings', async () => {
    const old = createTestDatabase();
    const { journal } = migrations;
    const libraryRelease = { ...journal, entries: journal.entries.slice(0, 3) };
    await migrate(old, { ...migrations, journal: libraryRelease });
    old.run(sql`PRAGMA foreign_keys = ON`);
    createSettingsRepository(old).setThemePreference('dark');
    addOldTemplate(old, 'one', 'ไก่ย่าง');
    const rows = () => old.all<Record<string, unknown>>(sql`SELECT * FROM activity_templates`);
    const before = rows();

    await migrateDatabase(old);

    expect(before).toHaveLength(1);
    expect(rows()).toEqual(before.map((row) => ({ ...row, more_categories: '' })));
    const templates = createTemplateRepository(old, { createId: () => 'new' });
    expect(templates.get('one')).toMatchObject({ tags: ['a'], markdown: '- [ ] x\r\n' });
    expect(createSettingsRepository(old).getThemePreference()).toBe('dark');
    expect(old.all(sql`SELECT * FROM activities`)).toEqual([]);
  });

  it('upgrades an M2 database without changing activities or ticks', async () => {
    const old = createTestDatabase();
    const { journal } = migrations;
    const executionRelease = { ...journal, entries: journal.entries.slice(0, 4) };
    await migrate(old, { ...migrations, journal: executionRelease });
    old.run(sql`PRAGMA foreign_keys = ON`);
    // Written as M2 did, because the repository now expects the new columns.
    for (const [id, status, finishedAt] of [
      ['a', 'in_progress', null],
      ['b', 'completed', 20],
      ['c', 'skipped', 30],
    ]) {
      old.run(sql`INSERT INTO activities
        (id, template_revision, title, description, category_id, markdown, status, started_at,
          finished_at, created_at, updated_at)
        VALUES (${id}, 1, 'แกง', '', 'cooking', ${'- [ ] x\r\n'}, ${status}, 10, ${finishedAt}, 10, 10)`);
      old.run(sql`INSERT INTO checklist_items (id, activity_id, position, checked_at)
        VALUES (${`item-${id}`}, ${id}, 0, 15)`);
    }
    const before = old.all<Record<string, unknown>>(sql`SELECT * FROM activities ORDER BY id`);
    const ticks = () => old.all(sql`SELECT * FROM checklist_items ORDER BY id`);
    const ticksBefore = ticks();

    await migrateDatabase(old);

    const noPlan = { planned_start: null, planned_end: null, planned_time_zone: null };
    const noReminder = { reminder_minutes: null };
    expect(before).toHaveLength(3);
    expect(old.all(sql`SELECT * FROM activities ORDER BY id`)).toEqual(
      before.map((row) => ({ ...row, ...noPlan, ...noReminder, ...noRepeat })),
    );
    expect(ticks()).toEqual(ticksBefore);

    const repository = createActivityRepository(old, {
      createId: () => 'new',
      readChecks: () => [],
    });
    repository.reopen('b');
    expect(
      repository
        .listInProgress()
        .map(({ id }) => id)
        .sort(),
    ).toEqual(['a', 'b']);
    expect(repository.listPlanned()).toEqual([]);
  });

  it('upgrades an M3 database without changing plans, and adds no reminders', async () => {
    const old = createTestDatabase();
    const { journal } = migrations;
    const schedulingRelease = { ...journal, entries: journal.entries.slice(0, 5) };
    await migrate(old, { ...migrations, journal: schedulingRelease });
    old.run(sql`INSERT INTO activities
      (id, template_revision, title, description, category_id, markdown, status, planned_start,
        planned_end, planned_time_zone, created_at, updated_at)
      VALUES ('a', 1, 'แกง', '', 'cooking', ${'- [ ] x\r\n'}, 'planned', '2026-12-29T18:00',
        '2026-12-29T19:00', 'Asia/Bangkok', 10, 10)`);
    const before = old.all<Record<string, unknown>>(sql`SELECT * FROM activities`);

    await migrateDatabase(old);

    expect(before).toHaveLength(1);
    expect(old.all(sql`SELECT * FROM activities`)).toEqual(
      before.map((row) => ({ ...row, reminder_minutes: null, ...noRepeat })),
    );
  });

  it('makes only the trips of an older database events', async () => {
    const old = createTestDatabase();
    const { journal } = migrations;
    await migrate(old, {
      ...migrations,
      journal: { ...journal, entries: journal.entries.slice(0, 9) },
    });
    for (const [id, start, end] of [
      ['day', '2026-12-29T18:00', '2026-12-30T18:00'],
      ['night', '2026-12-29T18:00', '2026-12-30T17:59'],
      ['trip', '2026-12-29T08:00', '2027-01-02T20:00'],
      ['unplanned', null, null],
    ]) {
      old.run(sql`INSERT INTO activities
        (id, template_revision, title, description, category_id, markdown, status, planned_start,
          planned_end, planned_time_zone, created_at, updated_at)
        VALUES (${id}, 0, 'x', '', 'other', '', 'planned', ${start}, ${end}, 'Asia/Bangkok', 10, 10)`);
    }

    await migrateDatabase(old);

    expect(old.all(sql`SELECT id FROM activities WHERE is_event = 1 ORDER BY id`)).toEqual([
      { id: 'day' },
      { id: 'trip' },
    ]);
  });

  it('upgrades an M4 database without changing anything, and can then repeat', async () => {
    const old = createTestDatabase();
    const { journal } = migrations;
    const calendarRelease = { ...journal, entries: journal.entries.slice(0, 6) };
    await migrate(old, { ...migrations, journal: calendarRelease });
    old.run(sql`PRAGMA foreign_keys = ON`);
    let id = 0;
    const templateId = 'template';
    addOldTemplate(old, templateId, 'แกง');
    for (const [key, status, template, revision, reminder] of [
      ['copy', 'planned', templateId, 1, 10],
      ['own', 'in_progress', null, 0, null],
      ['done', 'completed', templateId, 1, 0],
    ]) {
      old.run(sql`INSERT INTO activities
        (id, template_id, template_revision, title, description, category_id, markdown, status,
          planned_start, planned_end, planned_time_zone, reminder_minutes, created_at, updated_at)
        VALUES (${key}, ${template}, ${revision}, 'แกง', '', 'cooking', ${'- [ ] x\r\n'}, ${status},
          '2026-12-29T18:00', '2026-12-29T19:00', 'Asia/Bangkok', ${reminder}, 10, 10)`);
      old.run(sql`INSERT INTO checklist_items (id, activity_id, position, checked_at)
        VALUES (${`item-${key}`}, ${key}, 0, 15)`);
    }
    const read = () =>
      ['activity_templates', 'tags', 'template_tags', 'checklist_items'].map((table) =>
        old.all<Record<string, unknown>>(sql.raw(`SELECT * FROM ${table} ORDER BY 1`)),
      );
    const before = old.all<Record<string, unknown>>(sql`SELECT * FROM activities ORDER BY id`);
    const othersBefore = read();

    await migrateDatabase(old);

    expect(before).toHaveLength(3);
    expect(old.all(sql`SELECT * FROM activities ORDER BY id`)).toEqual(
      before.map((row) => ({ ...row, ...noRepeat })),
    );
    const [oldTemplates = [], ...others] = othersBefore;
    expect(read()).toEqual([
      oldTemplates.map((row) => ({ ...row, more_categories: '' })),
      ...others,
    ]);

    const repository = createActivityRepository(old, {
      createId: () => `new-${++id}`,
      readChecks: () => [false],
    });
    const plan = { start: '2026-12-29T18:00', end: '2026-12-29T19:00', timeZone: 'Asia/Bangkok' };
    const repeat = { pattern: { unit: 'day', interval: 1 }, endDate: null } as const;
    const first = repository.startRepeating('copy', plan, 10, repeat);
    expect(repository.get(first)).toMatchObject({ title: 'แกง', templateId, reminderMinutes: 10 });
    expect(repository.get('copy')).toBeUndefined();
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

it('remembers whether to complete activities automatically, off by default', () => {
  const settings = createSettingsRepository(db);
  expect(settings.getCompleteWhenAllChecked()).toBe(false);
  settings.setCompleteWhenAllChecked(true);
  expect(createSettingsRepository(db).getCompleteWhenAllChecked()).toBe(true);
  expect(settings.getThemePreference()).toBe('system');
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
