import * as Notifications from 'expo-notifications';
import { usePathname, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { activityRepository } from '@/features/activities/activity-store';
import { onTableChange } from '@/db/use-database-query';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';

import { onAlarmAnswer, takeAlarmAnswer } from './alarm';
import { syncReminders } from './reminder-store';

// Without this, Android shows nothing while Dayflow is open.
Notifications.setNotificationHandler({
  handleNotification: () =>
    Promise.resolve({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
});

/** Keeps reminders in step while the app is open, and opens the activity of a tapped one. */
export function ReminderListener() {
  const { language } = useI18n();
  const timeZone = useTimeZone();

  useEffect(() => {
    // Again when the language or time zone changes, because the text depends on them.
    void syncReminders({ setAll: true });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncReminders({ setAll: true });
    });
    const stopListening = onTableChange(
      ['activities', 'recurrence_parts', 'recurrence_removed_dates'],
      () => void syncReminders(),
    );
    return () => {
      appState.remove();
      stopListening();
    };
  }, [language, timeZone]);

  useOpenTappedReminder();
  useAnsweredAlarm();
  return null;
}

/** Opens the activity of a reminder, unless it is on the screen already. */
function useOpenActivity() {
  const router = useRouter();
  const pathname = usePathname();
  const currentPath = useRef(pathname);
  useEffect(() => {
    // The ID of a repeat's date has an "@", which a path can write as "%40".
    currentPath.current = decodeURIComponent(pathname);
  }, [pathname]);

  return useCallback(
    (id: string) => {
      if (currentPath.current === `/activity/${id}`) return;
      router.push({ pathname: '/activity/[id]', params: { id } });
    },
    [router],
  );
}

/** "Start" on an alarm starts the activity as well. */
function useAnsweredAlarm() {
  const open = useOpenActivity();
  useEffect(() => {
    const answer = () => {
      const taken = takeAlarmAnswer();
      if (!taken) return;
      try {
        if (taken.starts) activityRepository.startPlanned(taken.id);
      } catch (error) {
        // Its screen has a "Start" too.
        console.error('The activity of an alarm could not be started', error);
      }
      open(taken.id);
    };
    answer();
    const stopListening = onAlarmAnswer(answer);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') answer();
    });
    return () => {
      stopListening();
      appState.remove();
    };
  }, [open]);
}

function useOpenTappedReminder() {
  const open = useOpenActivity();
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response) return;
    // Otherwise the same tap would open it again after a reload.
    Notifications.clearLastNotificationResponse();
    const id = response.notification.request.content.data?.activityId;
    if (typeof id === 'string') open(id);
  }, [response, open]);
}
