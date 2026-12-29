import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FloatingButton } from '@/components/ui/floating-button';
import { Screen, ScreenTitle } from '@/components/ui/screen';
import type { TemplateFilter } from '@/db/repositories/template-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { LibraryMenu } from '@/features/files/library-menu';
import { useImportFiles } from '@/features/files/use-import';
import { getSamples } from '@/features/templates/samples';
import { TemplateList } from '@/features/templates/template-list';
import { templateRepository } from '@/features/templates/template-store';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

export default function LibraryScreen() {
  const { t, language } = useI18n();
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
      <Screen title={t('tabs.library')}>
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
            label={t('library.addExamples')}
            variant="secondary"
            onPress={() => attempt(t, () => templateRepository.create(getSamples(language)))}
          />
        </EmptyState>
      </Screen>
    );
  }

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center justify-between px-gutter">
        <ScreenTitle title={t('tabs.library')} />
        <LibraryMenu filter={filter} />
      </View>
      <TemplateList filter={filter} onFilter={setFilter} onPress={openTemplate} />
      <FloatingButton label={t('library.new')} onPress={openNew} />
    </View>
  );
}
