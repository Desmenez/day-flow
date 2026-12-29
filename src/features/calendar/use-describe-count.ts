import { useI18n } from '@/i18n/use-i18n';

/** For example "29 plans · 10 done". */
export function useDescribeCount() {
  const { t } = useI18n();
  return ({ total, done }: { total: number; done: number }) =>
    [
      total === 1 ? t('calendar.onePlan') : t('calendar.plans', { count: total }),
      done > 0 && t('calendar.done', { count: done }),
    ]
      .filter(Boolean)
      .join(' · ');
}
