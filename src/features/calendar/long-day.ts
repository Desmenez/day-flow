import type { Language } from '@/i18n/translate';
import type { Translate } from '@/i18n/use-i18n';
import { formatDay } from '@/utils/format-date';
import { dateOf, timeOf } from '@/utils/wall-time';

import { dayOfLong, type CalendarItem } from './calendar';

type Options = { today: string; language: Language; t: Translate };

/** One day of a long activity, for example "Day 2 of 3 · until Fri 1 Jan, 18:00". */
export function describeLongDay(
  item: CalendarItem,
  date: string,
  { today, language, t }: Options,
): string {
  const { day, days } = dayOfLong(item, date);
  const time =
    day === days
      ? t('plan.until', { time: timeOf(item.end) })
      : day === 1
        ? t('plan.from', { time: timeOf(item.start) })
        : t('plan.until', {
            time: `${formatDay(dateOf(item.end), today, language)}, ${timeOf(item.end)}`,
          });
  return `${t('plan.dayOf', { day, days })} · ${time}`;
}
