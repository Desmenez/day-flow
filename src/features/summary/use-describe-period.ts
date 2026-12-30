import { useI18n } from '@/i18n/use-i18n';
import { readFirstWeekday } from '@/utils/first-weekday';
import { formatMonth, formatShortRange } from '@/utils/format-date';

import { datesOf, type Period } from './summary';

/** The name of a week or a month, such as "20–26 Dec" or "December 2026". */
export function useDescribePeriod() {
  const { language } = useI18n();
  return (period: Period, date: string, today: string) => {
    if (period === 'month') return formatMonth(date, language);
    const dates = datesOf('week', date, readFirstWeekday());
    return formatShortRange(dates[0] ?? date, dates.at(-1) ?? date, today, language);
  };
}
