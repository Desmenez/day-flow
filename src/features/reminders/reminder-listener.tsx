import * as Notifications from 'expo-notifications';
import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { onTableChange } from '@/db/use-database-query';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';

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
  return null;
}

function useOpenTappedReminder() {
  const router = useRouter();
  const pathname = usePathname();
  const response = Notifications.useLastNotificationResponse();
  const currentPath = useRef(pathname);
  useEffect(() => {
    // The ID of a repeat's date has an "@", which a path can write as "%40".
    currentPath.current = decodeURIComponent(pathname);
  }, [pathname]);

  useEffect(() => {
    if (!response) return;
    // Otherwise the same tap would open it again after a reload.
    Notifications.clearLastNotificationResponse();
    const id = response.notification.request.content.data?.activityId;
    if (typeof id !== 'string' || currentPath.current === `/activity/${id}`) return;
    router.push({ pathname: '/activity/[id]', params: { id } });
  }, [response, router]);
}
