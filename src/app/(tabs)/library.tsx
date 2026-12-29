import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FloatingButton } from '@/components/ui/floating-button';
import { BarFade, Glow } from '@/components/ui/gradients';
import { Screen, ScreenTitle } from '@/components/ui/screen';
import type { TemplateFilter } from '@/db/repositories/template-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { LibraryMenu } from '@/features/files/library-menu';
import { useImportFiles } from '@/features/files/use-import';
import { TemplateList } from '@/features/templates/template-list';
import { templateRepository } from '@/features/templates/template-store';
import { useI18n } from '@/i18n/use-i18n';

export default function LibraryScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const importFiles = useImportFiles();
  const [filter, setFilter] = useState<TemplateFilter>({});
  const total = useDatabaseQuery(templateRepository.count);

  const openTemplate = useCallback(
    (id: string) => router.push({ pathname: '/template/[id]', params: { id } }),
    [router],
  );
  const openNew = () => router.push('/template/new');

  if (total === 0) {
    return (
      <Screen title={t('tabs.library')} action={{ label: t('library.new'), onPress: openNew }}>
        <EmptyState
          icon="library-outline"
          title={t('library.empty.title')}
          body={t('library.empty.body')}
        >
          <Button label={t('library.new')} icon="add" onPress={openNew} />
          <Button
            label={t('files.import')}
            icon="download-outline"
            variant="secondary"
            onPress={() => void importFiles()}
          />
          <Button
            label={t('library.ready')}
            icon="sparkles-outline"
            variant="secondary"
            onPress={() => router.push('/template/ready')}
          />
        </EmptyState>
      </Screen>
    );
  }

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
      <Glow />
      <View className="flex-row items-start justify-between px-gutter">
        <ScreenTitle title={t('tabs.library')} />
        <View className="pt-[17px]">
          <LibraryMenu filter={filter} />
        </View>
      </View>
      <TemplateList filter={filter} onFilter={setFilter} onPress={openTemplate} />
      <BarFade />
      <FloatingButton label={t('library.new')} onPress={openNew} />
    </View>
  );
}
