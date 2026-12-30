import { combinePhones } from './combine-phones';
import { createReminderSync, type ReminderPhone } from './reminder-sync';
import type { Reminder } from './reminders';

/** A pretend phone that remembers what is set and what is shown. */
function createPhone() {
  const [scheduled, shown] = [new Set<string>(), new Set<string>()];
  const phone: ReminderPhone = {
    listScheduled: () => Promise.resolve([...scheduled]),
    listShown: () => Promise.resolve([...shown]),
    schedule: ({ activityId }) => Promise.resolve(void scheduled.add(activityId)),
    cancel: (id) => Promise.resolve(void scheduled.delete(id)),
    dismiss: (id) => Promise.resolve(void shown.delete(id)),
  };
  return { phone, scheduled, shown };
}

const now = new Date('2026-12-29T12:00Z');
const reminder = (activityId: string, isAlarm = false, minutes = 10): Reminder => ({
  activityId,
  at: new Date(now.getTime() + minutes * 60_000),
  title: 'Run',
  body: '',
  isAlarm,
});

function setUp() {
  const [notifications, alarms] = [createPhone(), createPhone()];
  let reminders: Reminder[] = [];
  const sync = createReminderSync({
    phone: combinePhones(notifications.phone, alarms.phone),
    load: () => reminders,
    now: () => now,
    onDone: () => undefined,
  });
  const syncWith = (next: Reminder[]) => {
    reminders = next;
    return sync();
  };
  return { notifications, alarms, syncWith };
}

it('sets each reminder in its own way', async () => {
  const { notifications, alarms, syncWith } = setUp();
  await syncWith([reminder('a'), reminder('b', true)]);
  expect([...notifications.scheduled]).toEqual(['a']);
  expect([...alarms.scheduled]).toEqual(['b']);
});

it('leaves only the new one when the user changes how to be reminded', async () => {
  const { notifications, alarms, syncWith } = setUp();
  await syncWith([reminder('a')]);
  await syncWith([reminder('a', true)]);
  expect([...notifications.scheduled]).toEqual([]);
  expect([...alarms.scheduled]).toEqual(['a']);
  await syncWith([reminder('a')]);
  expect([...notifications.scheduled]).toEqual(['a']);
  expect([...alarms.scheduled]).toEqual([]);
});

it('keeps the old one if the new one could not be set', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const { notifications, alarms, syncWith } = setUp();
  await syncWith([reminder('a')]);
  alarms.phone.schedule = () => Promise.reject(new Error('No'));
  await syncWith([reminder('a', true)]);
  expect([...notifications.scheduled]).toEqual(['a']);
});

it('ends an alarm that rang once its activity is started, and not before', async () => {
  const { alarms, syncWith } = setUp();
  alarms.shown.add('a');
  await syncWith([reminder('a', true, -5)]);
  expect([...alarms.shown]).toEqual(['a']);
  await syncWith([]);
  expect([...alarms.shown]).toEqual([]);
});

it('is only notifications where there are no alarms', () => {
  const { phone } = createPhone();
  expect(combinePhones(phone, undefined)).toBe(phone);
});
