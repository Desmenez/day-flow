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
