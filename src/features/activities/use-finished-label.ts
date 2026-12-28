import type { Activity } from '@/db/repositories/activity-repository';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';
import { formatMoment } from '@/utils/format-date';

/** For example "Completed 28 Dec, 14:32". */
export function useFinishedLabel() {
  const { t, language } = useI18n();
  const timeZone = useTimeZone();
  return ({ status, finishedAt }: Pick<Activity, 'status' | 'finishedAt'>) => {
    const time = finishedAt ? formatMoment(finishedAt, { language, timeZone }) : '';
    return t(status === 'skipped' ? 'activity.skippedAt' : 'activity.completedAt', { time });
  };
}
