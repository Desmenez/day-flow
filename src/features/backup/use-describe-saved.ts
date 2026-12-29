import { useI18n } from '@/i18n/use-i18n';
import { formatDay } from '@/utils/format-date';
import { dateOf, timeOf, toWallTime, type WallTime } from '@/utils/wall-time';

/** When a copy was saved, for example "Tue 29 Dec, 18:05". */
export function useDescribeSaved(timeZone: string) {
  const { language } = useI18n();
  return (savedAt: WallTime): string => {
    const today = dateOf(toWallTime(new Date(), timeZone));
    return `${formatDay(dateOf(savedAt), today, language)}, ${timeOf(savedAt)}`;
  };
}
