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
  return formatDate(date, language, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: date.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
  });
}

/** A date such as "2026-12-31" as "Thursday", "31 December" and "Thursday 31 December". */
export function formatLongDay(date: string, today: string, language: Language) {
  const year = date.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric';
  const day = { day: 'numeric', month: 'long', year } as const;
  return {
    weekday: formatDate(date, language, { weekday: 'long' }),
    day: formatDate(date, language, day),
    full: formatDate(date, language, { ...day, weekday: 'long' }),
  };
}

const formatDate = (date: string, language: Language, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(LOCALE_TAG[language], { ...options, timeZone: 'UTC' }).format(
    new Date(`${date}T00:00Z`),
  );

/** A day of any year, for example "15 Mar". `month` is 1 to 12. */
export function formatYearDay(month: number, day: number, language: Language): string {
  // A leap year, so that 29 February exists.
  const date = `2028-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return formatDate(date, language, { day: 'numeric', month: 'short' });
}

/** For example "28 Dec – 3 Jan", with the year at the end if it isn't this year's. */
export function formatDateRange(
  first: string,
  last: string,
  today: string,
  language: Language,
): string {
  const year = last.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric';
  const start = formatDate(first, language, { day: 'numeric', month: 'short' });
  const end = formatDate(last, language, { day: 'numeric', month: 'short', year });
  // Non-breaking spaces, so a long title is split between the dates and not inside one.
  return `${start.replace(/ /g, '\u00A0')} – ${end.replace(/ /g, '\u00A0')}`;
}

/** The same, but shorter: "20–26 Dec" in one month, and no year if one of them is in this year. */
export function formatShortRange(
  first: string,
  last: string,
  today: string,
  language: Language,
): string {
  const isThisYear = [first, last].some((date) => date.slice(0, 4) === today.slice(0, 4));
  if (first.slice(0, 7) !== last.slice(0, 7)) {
    return formatDateRange(first, last, isThisYear ? last : today, language);
  }
  const year = isThisYear ? undefined : 'numeric';
  const end = formatDate(last, language, { day: 'numeric', month: 'short', year });
  return `${Number(first.slice(-2))}–${end.replace(/ /g, '\u00A0')}`;
}

/** For example "December 2026" or "ธันวาคม 2569". */
export const formatMonth = (date: string, language: Language): string =>
  formatDate(date, language, { month: 'long', year: 'numeric' });

/** For example "December", without the year. */
export const formatMonthName = (date: string, language: Language): string =>
  formatDate(date, language, { month: 'long' });

/** For example "2026", or "2569" in Thai. */
export const formatYear = (date: string, language: Language): string =>
  new Intl.DateTimeFormat(LOCALE_TAG[language], { year: 'numeric', timeZone: 'UTC' })
    .formatToParts(new Date(`${date}T00:00Z`))
    .filter(({ type }) => type === 'year')
    .map(({ value }) => value)
    .join('');

/** For example "Tue" or "อ". Thai's short names are too long for a calendar column. */
export const formatWeekday = (date: string, language: Language): string =>
  formatDate(date, language, { weekday: language === 'th' ? 'narrow' : 'short' });
