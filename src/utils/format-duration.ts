import type { Translate } from '@/i18n/use-i18n';

/** For example "45 min", "2 h" or "1 h 30 min". */
export function formatDuration(totalMinutes: number, t: Translate): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return t('duration.minutes', { minutes });
  if (minutes === 0) return t('duration.hours', { hours });
  return t('duration.hoursMinutes', { hours, minutes });
}
