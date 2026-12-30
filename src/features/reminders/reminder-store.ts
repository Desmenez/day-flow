import { getLocales } from 'expo-localization';
import * as Notifications from 'expo-notifications';
import { useSyncExternalStore } from 'react';
import { Linking } from 'react-native';

import { activityRepository, readTasks, repeats } from '@/features/activities/activity-store';
import { readTimeZone } from '@/hooks/use-time-zone';
import { resolveLanguage, translate } from '@/i18n/translate';
import type { Translate } from '@/i18n/use-i18n';

import { alarmPhone, updateAlarmLook } from './alarm';
import { combinePhones } from './combine-phones';
import { createReminderSync, type ReminderPhone } from './reminder-sync';
import {
  listReminders,
  REMINDER_DAYS,
  selectReminders,
  TOP_UP_ID,
  type Reminder,
} from './reminders';

const CHANNEL_ID = 'reminders';
const ID_PREFIX = 'reminder:';
const TEST_ID = 'test-reminder';
const TEST_DELAY_MS = 60_000;

const toId = (activityId: string) => `${ID_PREFIX}${activityId}`;
const toActivityIds = (ids: string[]) =>
  ids.filter((id) => id.startsWith(ID_PREFIX)).map((id) => id.slice(ID_PREFIX.length));

/** The phone's current language and time zone, for text written outside a screen. */
function readDevice() {
  const language = resolveLanguage(getLocales().map((locale) => locale.languageCode));
  const t: Translate = (key, values) => translate(language, key, values);
  return { language, t, timeZone: readTimeZone() };
}

async function scheduleNotification(
  identifier: string,
  { title, body, at, activityId }: Omit<Reminder, 'activityId'> & { activityId?: string },
) {
  await Notifications.scheduleNotificationAsync({
    identifier,
    // Without an activity, tapping it only opens Dayflow.
    content: { title, body, data: activityId && activityId !== TOP_UP_ID ? { activityId } : {} },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: at,
      channelId: CHANNEL_ID,
    },
  });
}

const notificationPhone: ReminderPhone = {
  listScheduled: async () => {
    const requests = await Notifications.getAllScheduledNotificationsAsync();
    return toActivityIds(requests.map((request) => request.identifier));
  },
  listShown: async () => {
    const shown = await Notifications.getPresentedNotificationsAsync();
    return toActivityIds(shown.map(({ request }) => request.identifier));
  },
  schedule: (reminder) => scheduleNotification(toId(reminder.activityId), reminder),
  cancel: (activityId) => Notifications.cancelScheduledNotificationAsync(toId(activityId)),
  dismiss: (activityId) => Notifications.dismissNotificationAsync(toId(activityId)),
};

type ReminderState = {
  /** Whether Android shows Dayflow's notifications. Undefined until known. */
  isAllowed: boolean | undefined;
  failedIds: ReadonlySet<string>;
};

let state: ReminderState = { isAllowed: undefined, failedIds: new Set() };
const subscribers = new Set<() => void>();

function setState(change: Partial<ReminderState>) {
  state = { ...state, ...change };
  subscribers.forEach((notify) => notify());
}

/** Adds the first step that isn't ticked to each alarm. The dates of a repeat share a text. */
function withFirstSteps(reminders: Reminder[], t: Translate): Reminder[] {
  const steps = new Map<string, string>();
  const readStep = (markdown: string) => {
    const words = readTasks(markdown).find(({ checked }) => !checked)?.text;
    return words ? t('alarm.first', { step: words }) : '';
  };
  return reminders.map((reminder) => {
    const markdown = reminder.isAlarm && activityRepository.get(reminder.activityId)?.markdown;
    if (!markdown) return reminder;
    const step = steps.get(markdown) ?? readStep(markdown);
    steps.set(markdown, step);
    return { ...reminder, step };
  });
}

function loadReminders(): Reminder[] {
  const now = new Date();
  const device = readDevice();
  const { planned, later } = repeats.listForReminders(now, REMINDER_DAYS);
  const topUp = { title: device.t('reminder.topUp.title'), body: device.t('reminder.topUp.body') };
  const [soon, rest] = [listReminders(planned, device), listReminders(later, device)];
  return withFirstSteps(selectReminders(soon, rest, now, topUp), device.t);
}

const syncPhone = createReminderSync({
  phone: combinePhones(notificationPhone, alarmPhone),
  load: loadReminders,
  onDone: (failedIds) => setState({ failedIds }),
});

async function readPermission() {
  // Android shows its question only once a channel exists. This also updates the name.
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: readDevice().t('reminder.channel'),
    importance: Notifications.AndroidImportance.HIGH,
  });
  const permission = await Notifications.getPermissionsAsync();
  const channel = await Notifications.getNotificationChannelAsync(CHANNEL_ID);
  const isAllowed =
    permission.status === 'granted' && channel?.importance !== Notifications.AndroidImportance.NONE;
  setState({ isAllowed });
  return { isAllowed, canAsk: permission.status !== 'granted' && permission.canAskAgain };
}

/** Makes the phone's reminders match the database, and checks if they can be shown. */
export async function syncReminders(options?: { setAll: boolean }): Promise<void> {
  try {
    await readPermission();
  } catch (error) {
    console.error('The notification permission could not be read', error);
  }
  try {
    updateAlarmLook(readDevice().t);
  } catch (error) {
    console.error('The look of alarms could not be changed', error);
  }
  await syncPhone(options);
}

/** Asks for permission if Android still allows asking. Returns whether reminders can be shown. */
export async function askForReminders(): Promise<boolean> {
  try {
    const { isAllowed, canAsk } = await readPermission();
    if (isAllowed || !canAsk) return isAllowed;
    await Notifications.requestPermissionsAsync();
    return (await readPermission()).isAllowed;
  } catch (error) {
    console.error('Asking for permission failed', error);
    return false;
  }
}

/** Asks, or opens Android's settings if it no longer allows asking. */
export async function turnOnReminders(): Promise<void> {
  const { isAllowed, canAsk } = await readPermission();
  if (isAllowed) return;
  if (canAsk) await askForReminders();
  else await Linking.openSettings();
}

/** Sends a reminder in one minute, the same way as a real one. */
export async function sendTestReminder(): Promise<void> {
  const { t } = readDevice();
  await scheduleNotification(TEST_ID, {
    title: t('reminder.test.title'),
    body: t('reminder.test.body'),
    at: new Date(Date.now() + TEST_DELAY_MS),
  });
}

export function useReminderState(): ReminderState {
  return useSyncExternalStore(
    (notify) => {
      subscribers.add(notify);
      return () => subscribers.delete(notify);
    },
    () => state,
  );
}
