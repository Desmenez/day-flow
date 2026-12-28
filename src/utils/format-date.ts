import type { Language } from '@/i18n/translate';

/**
 * Calendars are set explicitly so output doesn't depend on the device's ICU
 * defaults. Thai readers expect Buddhist-era years (2026 is 2569).
 */
const LOCALE_TAG: Record<Language, string> = {
  en: 'en-GB-u-ca-gregory',
  th: 'th-TH-u-ca-buddhist',
};

type FormatOptions = { language: Language; timeZone: string };

/** For example "Monday 28 December" or "วันจันทร์ที่ 28 ธันวาคม". */
export function formatDayHeading(instant: Date, { language, timeZone }: FormatOptions): string {
  return new Intl.DateTimeFormat(LOCALE_TAG[language], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone,
  }).format(instant);
}

/** For example "28 Dec, 14:32" or "28 ธ.ค. 14:32". */
export function formatMoment(instant: Date, { language, timeZone }: FormatOptions): string {
  return new Intl.DateTimeFormat(LOCALE_TAG[language], {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).format(instant);
}

/** A date such as "2026-12-29" as "Tue 29 Dec", with the year if it isn't this year's. */
export function formatDay(date: string, today: string, language: Language): string {
  return new Intl.DateTimeFormat(LOCALE_TAG[language], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: date.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00Z`));
}
