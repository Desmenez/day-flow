import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { useI18n } from '@/i18n/use-i18n';

export default function CalendarScreen() {
  const { t } = useI18n();

  return (
    <Screen title={t('tabs.calendar')}>
      <EmptyState
        icon="calendar-outline"
        title={t('calendar.empty.title')}
        body={t('calendar.empty.body')}
      />
    </Screen>
  );
}
