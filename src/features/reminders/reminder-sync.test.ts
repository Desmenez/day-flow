import { migrateDatabase } from '@/db/migrate';
import { createActivityRepository } from '@/db/repositories/activity-repository';
import { createTemplateRepository } from '@/db/repositories/template-repository';
import { translate } from '@/i18n/translate';
import { createTestDatabase } from '@/test/test-database';

import { createReminderSync } from './reminder-sync';
import { listReminders, type Reminder } from './reminders';

const timeZone = 'Asia/Bangkok';
const at = (time: string) => new Date(`2026-12-29T${time}:00+07:00`);
const plan = (start: string, end: string) => ({
  start: `2026-12-29T${start}`,
  end: `2026-12-29T${end}`,
  timeZone,
});
const input = {
  title: 'Curry',
  description: '',
  categoryId: 'cooking',
  durationMinutes: 60,
  tags: [],
  markdown: '- [ ] a',
};

/** The real repositories with a pretend phone, whose clock the test moves. */
async function setUp() {
  const db = createTestDatabase();
  await migrateDatabase(db);
  let id = 0;
  let time = at('12:00');
  const dependencies = { createId: () => `id-${++id}`, readChecks: () => [false], now: () => time };
  const templates = createTemplateRepository(db, dependencies);
  const activities = createActivityRepository(db, dependencies);
  const templateId = templates.create([input])[0] ?? '';
  const getTemplate = () => {
    const template = templates.get(templateId);
    if (!template) throw new Error('Missing test data');
    return template;
  };

  const scheduled = new Map<string, Reminder>();
  const shown = new Set<string>();
  const schedule = jest.fn((reminder: Reminder) => {
    scheduled.set(reminder.activityId, reminder);
    return Promise.resolve();
  });
  const listShown = jest.fn(() => Promise.resolve([...shown]));
  const failed: string[][] = [];
  const load = jest.fn(() =>
    listReminders(activities.listPlanned(), {
      timeZone,
      language: 'en',
      t: (key, values) => translate('en', key, values),
    }),
  );
  const sync = createReminderSync({
    phone: {
      listScheduled: () => Promise.resolve([...scheduled.keys()]),
      listShown: () => listShown(),
      schedule,
      cancel: (key) => Promise.resolve(void scheduled.delete(key)),
      dismiss: (key) => Promise.resolve(void shown.delete(key)),
    },
    load,
    now: () => time,
    onDone: (ids) => failed.push([...ids]),
  });

  return {
    activities,
    templates,
    templateId,
    getTemplate,
    schedule,
    listShown,
    scheduled,
    shown,
    failed,
    load,
    sync,
    add: (reminder: number | null = 10) =>
      activities.schedule(getTemplate(), [false], plan('18:00', '19:00'), reminder),
    /** Moves the clock, and shows reminders whose time has come. */
    advanceTo: (moment: string) => {
      time = at(moment);
      for (const [key, reminder] of scheduled) {
        if (reminder.at > time) continue;
        scheduled.delete(key);
        shown.add(key);
      }
    },
  };
}

type Setup = Awaited<ReturnType<typeof setUp>>;
let s: Setup;
beforeEach(async () => {
  s = await setUp();
});

it('sets a reminder for a planned activity, and none without one', async () => {
  const id = s.add(10);
  s.add(null);
  await s.sync();
  expect([...s.scheduled.values()]).toEqual([
    { activityId: id, at: at('17:50'), title: 'Curry', body: '18:00–19:00' },
  ]);
});

describe('before it arrives', () => {
  it.each<[string, (setup: Setup, id: string) => void]>([
    ['started', ({ activities }, id) => activities.startPlanned(id)],
    ['skipped', ({ activities }, id) => activities.skip(id)],
    ['deleted', ({ activities }, id) => activities.delete(id)],
    [
      'set to no reminder',
      ({ activities }, id) => activities.changePlan(id, plan('18:00', '19:00'), null),
    ],
    [
      'moved so close that its time has passed',
      ({ activities }, id) => activities.changePlan(id, plan('12:05', '13:00'), 10),
    ],
  ])('is cancelled when the activity is %s', async (_name, change) => {
    const id = s.add();
    await s.sync();
    change(s, id);
    await s.sync();
    expect(s.scheduled.size).toBe(0);
  });

  it('moves with the time', async () => {
    const id = s.add();
    await s.sync();
    s.activities.changePlan(id, plan('20:00', '21:00'), 30);
    await s.sync();
    expect(s.scheduled.get(id)).toMatchObject({ at: at('19:30'), body: '20:00–21:00' });
  });

  it('gets the new title when updated from the template', async () => {
    const id = s.add();
    await s.sync();
    s.templates.update(s.templateId, { ...input, title: 'Green curry' });
    await s.sync();
    expect(s.scheduled.get(id)?.title).toBe('Curry');
    s.activities.updateFromTemplate(id, s.getTemplate(), [{ checkedAt: null }]);
    await s.sync();
    expect(s.scheduled.get(id)).toMatchObject({ title: 'Green curry', at: at('17:50') });
  });

  it('stays when its template is deleted', async () => {
    const id = s.add();
    s.templates.delete(s.templateId);
    await s.sync();
    expect(s.scheduled.has(id)).toBe(true);
  });

  it('comes back with Reopen, unless its time has passed', async () => {
    const id = s.add();
    s.activities.skip(id);
    await s.sync();
    s.activities.reopen(id);
    await s.sync();
    expect(s.scheduled.has(id)).toBe(true);

    s.activities.skip(id);
    await s.sync();
    s.advanceTo('17:55');
    s.activities.reopen(id);
    await s.sync();
    expect(s.scheduled.size + s.shown.size).toBe(0);
  });
});

describe('after it has arrived', () => {
  it('stays in the list while the activity waits to be started', async () => {
    const id = s.add();
    await s.sync();
    s.advanceTo('17:51');
    await s.sync();
    expect([...s.shown]).toEqual([id]);
    expect(s.scheduled.size).toBe(0);
  });

  it.each<[string, (setup: Setup, id: string) => void]>([
    ['started', ({ activities }, id) => activities.startPlanned(id)],
    ['skipped', ({ activities }, id) => activities.skip(id)],
    ['deleted', ({ activities }, id) => activities.delete(id)],
    [
      'moved to later',
      ({ activities }, id) => activities.changePlan(id, plan('20:00', '21:00'), 10),
    ],
  ])('is removed when the activity is %s', async (_name, change) => {
    const id = s.add();
    await s.sync();
    s.advanceTo('17:51');
    change(s, id);
    await s.sync();
    expect(s.shown.size).toBe(0);
  });
});

describe('sync', () => {
  it('sets only what changed, and everything again when asked', async () => {
    s.add();
    s.add();
    await s.sync();
    await s.sync();
    expect(s.schedule).toHaveBeenCalledTimes(2);
    // The phone may have dropped the alarms even though its list still has them.
    await s.sync({ setAll: true });
    expect(s.schedule).toHaveBeenCalledTimes(4);
  });

  it('ends with the latest data when changes arrive during a round', async () => {
    const id = s.add();
    const first = s.sync();
    s.schedule.mockImplementationOnce((reminder) => {
      s.scheduled.set(reminder.activityId, reminder);
      s.activities.skip(id);
      void s.sync();
      return Promise.resolve();
    });
    await first;
    expect(s.scheduled.size).toBe(0);
    expect(s.load).toHaveBeenCalledTimes(2);
  });

  it.each([false, true])(
    'leaves one alone that arrives during a round (setAll: %s)',
    async (setAll) => {
      const id = s.add();
      await s.sync();
      s.listShown.mockImplementationOnce(() => {
        s.advanceTo('17:50');
        return Promise.resolve([...s.shown]);
      });
      await s.sync({ setAll });
      expect([...s.shown]).toEqual([id]);
      expect(s.scheduled.size).toBe(0);
    },
  );

  it('still sets a new one whose time comes during the round', async () => {
    const id = s.add();
    s.listShown.mockImplementationOnce(() => {
      s.advanceTo('17:50');
      return Promise.resolve([]);
    });
    await s.sync();
    expect(s.scheduled.has(id)).toBe(true);
  });

  it('reports a reminder that could not be set, sets the others, and tries again', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const [broken, fine] = [s.add(), s.add()];
    s.schedule.mockRejectedValueOnce(new Error('No'));
    await s.sync();
    expect(s.failed.at(-1)).toEqual([broken]);
    expect([...s.scheduled.keys()]).toEqual([fine]);

    await s.sync();
    expect(s.failed.at(-1)).toEqual([]);
    expect(s.scheduled.size).toBe(2);
  });
});
