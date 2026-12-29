import { useCallback, useMemo, useState } from 'react';
import { SectionList } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Text } from '@/components/ui/text';
import type { ActivitySummary, HistoryFilter } from '@/db/repositories/activity-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { ActivityRow, type RowDetail } from '@/features/activities/activity-list';
import { activityRepository } from '@/features/activities/activity-store';
import { useDescribePlan } from '@/features/activities/use-describe-plan';
import { useCategories } from '@/features/templates/use-categories';
import { useI18n } from '@/i18n/use-i18n';
import { timeOf, toWallTime } from '@/utils/wall-time';

import { groupByDay } from './history';
import { HistoryFilters } from './history-filters';

/** How many more activities to read when the end of the list is near. */
const PAGE = 100;

/** Every finished activity by day, with search and filters. Or only those of one template. */
export function HistoryList({ templateId }: { templateId?: string }) {
  const { t } = useI18n();
  const { timeZone, describeDay } = useDescribePlan();
  const categories = useCategories().byId;
  const [filter, setFilter] = useState<HistoryFilter>({});
  const [limit, setLimit] = useState(PAGE);
  const finished = useDatabaseQuery(
    useCallback(
      () => activityRepository.listFinished({ ...filter, templateId }, limit),
      [filter, templateId, limit],
    ),
  );
  const days = useMemo(() => groupByDay(finished, timeZone), [finished, timeZone]);
  const isFiltered = Boolean(filter.search?.trim() || filter.categoryId || filter.status);

  const changeFilter = (next: HistoryFilter) => {
    setFilter(next);
    setLimit(PAGE);
  };
  const describe = ({
    status,
    finishedAt,
    totalItems,
    checkedItems,
  }: ActivitySummary): RowDetail => {
    const isCompleted = status === 'completed';
    const time = finishedAt ? timeOf(toWallTime(finishedAt, timeZone)) : '';
    const text = t(isCompleted ? 'activity.completedAt' : 'activity.skippedAt', { time });
    const progress = t('activity.progress', { checked: checkedItems, total: totalItems });
    return {
      text: totalItems > 0 ? `${text} · ${progress}` : text,
      icon: isCompleted ? 'checkmark-circle' : 'play-skip-forward-circle',
      isFaded: !isCompleted,
      isHollow: !isCompleted,
    };
  };

  if (finished.length === 0 && !isFiltered) {
    return (
      <EmptyState
        icon="time-outline"
        title={t('history.empty.title')}
        body={t('history.empty.body')}
      />
    );
  }
  return (
    <>
      {templateId ? null : <HistoryFilters filter={filter} onChange={changeFilter} />}
      <SectionList
        // A new list for each search, so that it opens at the latest result.
        key={JSON.stringify(filter)}
        sections={days}
        keyExtractor={(activity) => activity.id}
        renderSectionHeader={({ section }) => (
          <Text
            variant="label"
            accessibilityRole="header"
            className="bg-canvas px-gutter pb-1 pt-3"
          >
            {describeDay(section.date)}
          </Text>
        )}
        renderItem={({ item }) => (
          <ActivityRow
            activity={item}
            category={categories.get(item.categoryId)}
            detail={describe(item)}
          />
        )}
        stickySectionHeadersEnabled
        initialNumToRender={15}
        onEndReachedThreshold={1}
        onEndReached={() => {
          if (finished.length === limit) setLimit(limit + PAGE);
        }}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="grow pb-8"
        ListEmptyComponent={
          <EmptyState
            icon="search-outline"
            title={t('history.noResults.title')}
            body={t('library.noResults.body')}
          >
            <Button
              label={t('library.noResults.clear')}
              variant="secondary"
              onPress={() => changeFilter({})}
            />
          </EmptyState>
        }
      />
    </>
  );
}
