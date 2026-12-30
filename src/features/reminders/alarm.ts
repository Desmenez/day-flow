import { requireOptionalNativeModule, type NativeModule } from 'expo';
import { Appearance } from 'react-native';

import type { Translate } from '@/i18n/use-i18n';
import { colors } from '@/theme/colors';

import type { ReminderPhone } from './reminder-sync';

type AlarmState = {
  /** Whether Android shows Dayflow's alarms at all. */
  canShow: boolean;
  /** Whether an alarm can fill the screen. If not, it is a bar at the top. */
  canFillScreen: boolean;
  /** Of the phone's alarms, from 0. */
  volume: number;
};

/** What the user tapped on an alarm to come to the app. */
type AlarmAnswer = { id: string; starts: boolean };

/** Dayflow's own Android code, in modules/dayflow-alarm. */
declare class AlarmModule extends NativeModule<{ onAnswer: () => void }> {
  setLook(look: string): void;
  set(id: string, at: number, title: string, detail: string, step: string): Promise<void>;
  cancel(id: string): Promise<void>;
  listSet(): Promise<string[]>;
  listUnanswered(): Promise<string[]>;
  stop(id: string): Promise<void>;
  takeAnswer(): AlarmAnswer | null;
  getState(): AlarmState;
  openFullScreenSettings(): void;
}

const alarms = requireOptionalNativeModule<AlarmModule>('DayflowAlarm');

/** Not an activity, so it belongs to nothing in the database. */
const TEST_ID = 'test';
const TEST_DELAY_MS = 10_000;

/** Expo Go doesn't have the Android code. Reminders are only notifications there. */
export const hasAlarms = alarms !== null;

const withoutTest = (ids: string[]) => ids.filter((id) => id !== TEST_ID);

/** Alarms as the phone has them. One that rang and waits for an answer counts as shown. */
export const alarmPhone: ReminderPhone | undefined = alarms
  ? {
      listScheduled: async () => withoutTest(await alarms.listSet()),
      listShown: async () => withoutTest(await alarms.listUnanswered()),
      schedule: ({ activityId, at, title, body, step = '' }) =>
        alarms.set(activityId, at.getTime(), title, body, step),
      cancel: (id) => alarms.cancel(id),
      dismiss: (id) => alarms.stop(id),
    }
  : undefined;

/** An alarm is drawn without the app, so the phone keeps its words and colours. */
export function updateAlarmLook(t: Translate): void {
  const theme = colors[Appearance.getColorScheme() === 'dark' ? 'dark' : 'light'];
  alarms?.setLook(
    JSON.stringify({
      channel: t('alarm.channel'),
      start: t('activity.start'),
      stop: t('alarm.stop'),
      snooze: t('alarm.snooze'),
      snoozeShort: t('alarm.snooze.short'),
      again: t('alarm.again'),
      missed: t('alarm.missed'),
      colors: {
        canvas: theme.canvas,
        glow: theme.glow,
        ink: theme.ink,
        muted: theme['ink-muted'],
        line: theme.line,
        accent: theme.accent,
        onAccent: theme['on-accent'],
        selected: theme.selected,
      },
    }),
  );
}

export const readAlarmState = (): AlarmState | undefined => alarms?.getState();

export const openFullScreenSettings = (): void => alarms?.openFullScreenSettings();

/** Rings in ten seconds, the same way as a real one. */
export async function sendTestAlarm(t: Translate): Promise<void> {
  updateAlarmLook(t);
  const at = Date.now() + TEST_DELAY_MS;
  await alarms?.set(TEST_ID, at, t('alarm.test.title'), t('alarm.test.detail'), '');
}

/** The answer that opened the app, once. The test alarm only opens it. */
export function takeAlarmAnswer(): AlarmAnswer | undefined {
  const answer = alarms?.takeAnswer();
  return answer && answer.id !== TEST_ID ? answer : undefined;
}

/** For an answer while the app is open. Returns what ends it. */
export function onAlarmAnswer(listener: () => void): () => void {
  const subscription = alarms?.addListener('onAnswer', listener);
  return () => subscription?.remove();
}
