import type { ReminderPhone } from './reminder-sync';

/**
 * Notifications and alarms as one phone. An activity has one or the other, so setting one takes
 * away the other, which it had before the user changed it.
 */
export function combinePhones(
  notifications: ReminderPhone,
  alarms: ReminderPhone | undefined,
): ReminderPhone {
  if (!alarms) return notifications;
  let [notified, ringing] = [new Set<string>(), new Set<string>()];
  const union = async (read: (phone: ReminderPhone) => Promise<string[]>) =>
    Promise.all([read(notifications), read(alarms)]);
  return {
    listScheduled: async () => {
      const [first, second] = await union((phone) => phone.listScheduled());
      [notified, ringing] = [new Set(first), new Set(second)];
      return [...new Set([...first, ...second])];
    },
    listShown: async () => {
      const [first, second] = await union((phone) => phone.listShown());
      return [...new Set([...first, ...second])];
    },
    schedule: async (reminder) => {
      const { activityId: id, isAlarm } = reminder;
      // First the new one: if it fails, the old one still comes.
      await (isAlarm ? alarms : notifications).schedule(reminder);
      if (isAlarm && notified.has(id)) await notifications.cancel(id);
      if (!isAlarm && ringing.has(id)) await alarms.cancel(id);
    },
    cancel: async (id) => {
      if (notified.has(id)) await notifications.cancel(id);
      if (ringing.has(id)) await alarms.cancel(id);
    },
    dismiss: async (id) => {
      await notifications.dismiss(id);
      await alarms.dismiss(id);
    },
  };
}
