import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { useNow } from '@/hooks/use-now';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';
import { formatDayHeading } from '@/utils/format-date';

export default function TodayScreen() {
  const { t, language } = useI18n();
  const timeZone = useTimeZone();
  const now = useNow();

  return (
    <Screen title={t('tabs.today')} subtitle={formatDayHeading(now, { language, timeZone })}>
      <EmptyState
        icon="today-outline"
        title={t('today.empty.title')}
        body={t('today.empty.body')}
      />
    </Screen>
  );
}
