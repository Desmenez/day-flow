import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import type { TemplateFilter } from '@/db/repositories/template-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import type { ScheduleParams } from '@/features/calendar/schedule-params';
import { TemplateList } from '@/features/templates/template-list';
import { templateRepository } from '@/features/templates/template-store';
import { useI18n } from '@/i18n/use-i18n';

/** Chooses a template to schedule, instead of writing something. */
export default function ChooseTemplateScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const { date, time, from } = useLocalSearchParams<ScheduleParams>();
  const [filter, setFilter] = useState<TemplateFilter>({});
  const total = useDatabaseQuery(templateRepository.count);
  const choose = useCallback(
    (id: string) =>
      router.push({ pathname: '/template/[id]/schedule', params: { id, date, time, from } }),
    [router, date, time, from],
  );

  return (
    <View className="flex-1 bg-canvas">
      <Stack.Screen options={{ title: t('calendar.chooseTemplate') }} />
      {total === 0 ? (
        <EmptyState
          icon="library-outline"
          title={t('library.empty.title')}
          body={t('library.empty.body')}
        >
          <Button
            label={t('library.new')}
            icon="add"
            onPress={() => router.push('/template/new')}
          />
        </EmptyState>
      ) : (
        <TemplateList filter={filter} onFilter={setFilter} onPress={choose} />
      )}
    </View>
  );
}
