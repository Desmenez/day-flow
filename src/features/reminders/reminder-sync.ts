import type { Reminder } from './reminders';

/** What the phone can do with reminders. Each is known by its activity's ID. */
export type ReminderPhone = {
  listScheduled: () => Promise<string[]>;
  /** Those that have arrived and are still in the notification list. */
  listShown: () => Promise<string[]>;
  /** Replaces the activity's earlier reminder, if it has one. */
  schedule: (reminder: Reminder) => Promise<void>;
  cancel: (activityId: string) => Promise<void>;
  dismiss: (activityId: string) => Promise<void>;
};

type Dependencies = {
  phone: ReminderPhone;
  /** The reminders that should exist, from the database. */
  load: () => Reminder[];
  now?: () => Date;
  /** Called after each round with the activities whose reminder couldn't be set. */
  onDone: (failedIds: ReadonlySet<string>) => void;
};

/**
 * Makes the phone's reminders match the database.
 *
 * The phone's own list isn't proof that a reminder will arrive: Android drops the
 * alarms of an app that is force-stopped, and the list still has them. So the first
 * round, and each one with `setAll`, sets every reminder again.
 */
export function createReminderSync({ phone, load, now = () => new Date(), onDone }: Dependencies) {
  /** What was set, by activity ID, so that unchanged reminders aren't set again. */
  const alreadySet = new Map<string, string>();
  let current: Promise<void> | undefined;
  let isRequested = false;
  let isSetAllRequested = false;

  async function runOnce() {
    const all = load();
    const time = now();
    const upcoming = new Map(all.filter((r) => r.at > time).map((r) => [r.activityId, r]));
    const past = new Set(all.filter((r) => r.at <= time).map((r) => r.activityId));
    const failedIds = new Set<string>();

    const tryEach = async (ids: Iterable<string>, work: (id: string) => Promise<void>) => {
      for (const id of ids) {
        try {
          await work(id);
        } catch (error) {
          console.error('A reminder could not be changed', error);
          failedIds.add(id);
        }
      }
    };
    const list = (read: () => Promise<string[]>) =>
      read().catch((error: unknown) => {
        console.error('Reminders could not be read', error);
        return [];
      });

    const scheduled = await list(phone.listScheduled);
    await tryEach(
      scheduled.filter((id) => !upcoming.has(id)),
      phone.cancel,
    );
    // One that has arrived stays until the activity is started, changed or removed. Its time may
    // have come after this round began, and an alarm that rings would stop if it was dismissed.
    const shown = await list(phone.listShown);
    const hasCome = (id: string) => past.has(id) || (upcoming.get(id)?.at ?? Infinity) <= now();
    await tryEach(
      shown.filter((id) => !hasCome(id)),
      phone.dismiss,
    );
    const known = new Set([...scheduled, ...shown]);

    for (const id of alreadySet.keys()) if (!upcoming.has(id)) alreadySet.delete(id);
    await tryEach(upcoming.keys(), async (id) => {
      const reminder = upcoming.get(id);
      const content = JSON.stringify(reminder);
      if (!reminder || alreadySet.get(id) === content) return;
      // The phone had it, so setting it again now would only make it come twice.
      if (known.has(id) && hasCome(id)) return;
      alreadySet.delete(id);
      await phone.schedule(reminder);
      alreadySet.set(id, content);
    });
    onDone(failedIds);
  }

  async function run() {
    try {
      while (isRequested) {
        if (isSetAllRequested) alreadySet.clear();
        isRequested = isSetAllRequested = false;
        await runOnce();
      }
    } finally {
      current = undefined;
    }
  }

  /** Rounds never overlap. A request made during one starts another with the latest data. */
  return function sync({ setAll = false } = {}): Promise<void> {
    isRequested = true;
    isSetAllRequested ||= setAll;
    current ??= Promise.resolve().then(run);
    return current;
  };
}
