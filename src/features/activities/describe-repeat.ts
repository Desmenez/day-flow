import type { Repeat } from '@/db/repositories/occurrences';
import type { Language } from '@/i18n/translate';
import type { Translate } from '@/i18n/use-i18n';
import { SHORTEST_MONTH, type Pattern, type Weekday } from '@/utils/recurrence';
import { formatDay, formatWeekday, formatYearDay } from '@/utils/format-date';
import { shiftDate } from '@/utils/wall-time';

type Options = { language: Language; t: Translate; today: string };

const A_MONDAY = '2026-12-28';

/** For example "Mon" or "จันทร์". Short Thai names differ between phones, so they aren't used. */
export function weekdayName(weekday: Weekday, language: Language): string {
  const day = new Date(`${shiftDate(A_MONDAY, weekday - 1)}T00:00Z`);
  const [locale, length] =
    language === 'th' ? ['th-TH', 'long' as const] : ['en-GB', 'short' as const];
  const name = new Intl.DateTimeFormat(locale, { weekday: length, timeZone: 'UTC' }).format(day);
  // "วันจันทร์" is "Monday" with the word for day.
  return name.replace(/^วัน/, '');
}

/** For example "Mon" or "จ", for seven of them beside each other. */
export const shortWeekday = (weekday: Weekday, language: Language): string =>
  formatWeekday(shiftDate(A_MONDAY, weekday - 1), language);

/** For example "Every week" or "Every 2 weeks". */
export const describeInterval = ({ unit, interval }: Pattern, t: Translate): string =>
  interval === 1 ? t(`repeat.every.${unit}`) : t(`repeat.everyFew.${unit}`, { count: interval });

/** For example "Every Mon, Wed" or "Every 2 months on day 15 · until 31 Mar 2027". */
export function describeRepeat({ pattern, endDate }: Repeat, options: Options): string {
  const { t, language, today } = options;
  const repeat = describePattern(pattern, options);
  if (!endDate) return repeat;
  return t('repeat.until', { repeat, date: formatDay(endDate, today, language) });
}

function describePattern(pattern: Pattern, options: Options): string {
  const { t, language } = options;
  const every = describeInterval(pattern, t);
  switch (pattern.unit) {
    case 'day':
      return every;
    case 'week': {
      const days = [...pattern.weekdays]
        .sort((a, b) => a - b)
        .map((day) => weekdayName(day, language))
        .join(', ');
      return pattern.interval === 1
        ? t('repeat.weekdays', { days })
        : t('repeat.onWeekdays', { every, days });
    }
    case 'month':
      return t('repeat.onDay', { every, day: pattern.day });
    case 'year':
      return t('repeat.onDate', {
        every,
        date: formatYearDay(pattern.month, pattern.day, language),
      });
  }
}

/** Whether some months or years don't have the day, and their last one is used. */
export const usesLastDay = (pattern: Pattern): boolean =>
  pattern.unit === 'month'
    ? pattern.day > SHORTEST_MONTH
    : pattern.unit === 'year' && pattern.month === 2 && pattern.day > SHORTEST_MONTH;
