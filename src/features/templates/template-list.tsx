import { useCallback } from 'react';
import { FlatList } from 'react-native';

import { useBarSpace } from '@/components/ui/bar-space';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import type { TemplateFilter } from '@/db/repositories/template-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { useI18n } from '@/i18n/use-i18n';

import { ReadyBanner } from './ready/ready-banner';
import { LibraryFilters } from './library-filters';
import { TemplateListItem } from './template-list-item';
import { templateRepository } from './template-store';
import { useCategories } from './use-categories';

type TemplateListProps = {
  filter: TemplateFilter;
  onFilter: (filter: TemplateFilter) => void;
  /** Keep this the same between renders. */
  onPress: (id: string) => void;
};

/** All templates, with search and filters. */
export function TemplateList({ filter, onFilter, onPress }: TemplateListProps) {
  const { t } = useI18n();
  const space = useBarSpace();
  const { categories, byId } = useCategories();
  const templates = useDatabaseQuery(useCallback(() => templateRepository.list(filter), [filter]));
  const isFiltered = Boolean(filter.search || filter.categoryId || filter.favoritesOnly);

  return (
    <>
      <LibraryFilters filter={filter} onChange={onFilter} categories={categories} />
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
        ListHeaderComponent={isFiltered ? null : ReadyBanner}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="grow"
        contentContainerStyle={{ paddingBottom: space }}
        ListEmptyComponent={
          <EmptyState
            icon="search-outline"
            title={t('library.noResults.title')}
            body={t('library.noResults.body')}
          >
            <Button
              label={t('library.noResults.clear')}
              variant="secondary"
              onPress={() => onFilter({})}
            />
          </EmptyState>
        }
      />
    </>
  );
}
