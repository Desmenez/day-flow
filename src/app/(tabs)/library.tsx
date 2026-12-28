import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen, ScreenTitle } from '@/components/ui/screen';
import type { TemplateFilter } from '@/db/repositories/template-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { LibraryFilters } from '@/features/templates/library-filters';
import { getSamples } from '@/features/templates/samples';
import { TemplateListItem } from '@/features/templates/template-list-item';
import { templateRepository } from '@/features/templates/template-store';
import { useCategories } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

export default function LibraryScreen() {
  const { t, language } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const themeColors = useThemeColors();
  const [filter, setFilter] = useState<TemplateFilter>({});
  const { categories, byId } = useCategories();
  const total = useDatabaseQuery(templateRepository.count);
  const templates = useDatabaseQuery(useCallback(() => templateRepository.list(filter), [filter]));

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
      <View className="px-gutter">
        <ScreenTitle title={t('tabs.library')} />
      </View>
      <LibraryFilters filter={filter} onChange={setFilter} categories={categories} />
      <FlatList
        data={templates}
        keyExtractor={(template) => template.id}
        renderItem={({ item }) => (
          <TemplateListItem
            template={item}
            category={byId.get(item.categoryId)}
            onPress={openTemplate}
          />
        )}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="grow pb-24"
        ListEmptyComponent={
          <EmptyState
            icon="search-outline"
            title={t('library.noResults.title')}
            body={t('library.noResults.body')}
          >
            <Button
              label={t('library.noResults.clear')}
              variant="secondary"
              onPress={() => setFilter({})}
            />
          </EmptyState>
        }
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('library.new')}
        onPress={openNew}
        className="absolute bottom-5 right-5 h-14 w-14 items-center justify-center rounded-card bg-accent active:opacity-80"
      >
        <Ionicons name="add" size={28} color={themeColors['on-accent']} />
      </Pressable>
    </View>
  );
}
