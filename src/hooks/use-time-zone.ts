import { getCalendars } from 'expo-localization';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

/** The device's IANA time zone right now, for example "Asia/Bangkok". */
export const readTimeZone = (): string =>
  getCalendars()[0]?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

function subscribe(onChange: () => void) {
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') onChange();
  });
  return () => subscription.remove();
}

/**
 * The device's time zone, read again whenever the app returns to the foreground.
 * `useCalendars` isn't enough: Android doesn't tell it when only the time zone changes.
 */
export const useTimeZone = (): string => useSyncExternalStore(subscribe, readTimeZone);
