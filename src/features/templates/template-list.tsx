import { useCallback, useState } from 'react';
import { FlatList } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import type { TemplateFilter } from '@/db/repositories/template-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { useI18n } from '@/i18n/use-i18n';

import { LibraryFilters } from './library-filters';
import { TemplateListItem } from './template-list-item';
import { templateRepository } from './template-store';
import { useCategories } from './use-categories';

/** All templates, with search and filters. Keep `onPress` the same between renders. */
export function TemplateList({ onPress }: { onPress: (id: string) => void }) {
  const { t } = useI18n();
  const [filter, setFilter] = useState<TemplateFilter>({});
  const { categories, byId } = useCategories();
  const templates = useDatabaseQuery(useCallback(() => templateRepository.list(filter), [filter]));

  return (
    <>
      <LibraryFilters filter={filter} onChange={setFilter} categories={categories} />
      <FlatList
        data={templates}
        keyExtractor={(template) => template.id}
        renderItem={({ item }) => (
          <TemplateListItem
            template={item}
            category={byId.get(item.categoryId)}
            onPress={onPress}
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
    </>
  );
}
