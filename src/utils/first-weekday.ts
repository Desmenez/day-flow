import { getCalendars } from 'expo-localization';

const MONDAY = 2;

/** From the phone's region and settings. 1 is Sunday and 7 is Saturday, as Android counts them. */
export const readFirstWeekday = (): number => getCalendars()[0]?.firstWeekday ?? MONDAY;
