import { useCalendars } from 'expo-localization';

/** The device's IANA time zone, for example "Asia/Bangkok". */
export function useTimeZone(): string {
  const deviceTimeZone = useCalendars()[0]?.timeZone;
  return deviceTimeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
}
