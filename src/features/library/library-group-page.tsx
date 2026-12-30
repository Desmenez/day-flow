import { useRouter } from 'expo-router';
import { useMemo, useState, type ComponentProps } from 'react';
import { SectionList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBarSpace } from '@/components/ui/bar-space';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FloatingButton } from '@/components/ui/floating-button';
import { BarFade, Glow } from '@/components/ui/gradients';
import { IconButton } from '@/components/ui/icon-button';
import { SearchField } from '@/components/ui/search-field';
import { Text } from '@/components/ui/text';
import type { ActivitySummary } from '@/db/repositories/activity-repository';
import type { TemplateFilter } from '@/db/repositories/template-repository';
import { useDescribePlan } from '@/features/activities/use-describe-plan';
import { LibraryMenu } from '@/features/files/library-menu';
import { useImportFiles } from '@/features/files/use-import';
import { groupByDay } from '@/features/history/history';
import { FilterChips } from '@/features/templates/library-filters';
import { ReadyBanner } from '@/features/templates/ready/ready-banner';
import { useCategories } from '@/features/templates/use-categories';
import { useI18n } from '@/i18n/use-i18n';
import { formatMonth, formatMonthName } from '@/utils/format-date';
import { toWallTime } from '@/utils/wall-time';

import {
  groupPlans,
  planItem,
  plansIn,
  templateItem,
  type LibraryGroup,
  type LibraryItem,
  type PlanSection,
} from './library';
import { useDone, usePlans, useTemplates } from './use-library';
import { useLibraryRows } from './use-library-rows';

type Section = { key: string; title?: string; data: LibraryItem[] };

/** How many more finished ones to read when the end of the list is near. */
const PAGE = 100;

/** One group of the Library, or all of them to search in. */
export function LibraryGroupPage({ group }: { group: LibraryGroup }) {
  const { t } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const space = useBarSpace();
  const { categories } = useCategories();
  const isAll = group === 'all';
  const [filter, setFilter] = useState<TemplateFilter>({});
  const [isSearching, setIsSearching] = useState(isAll);
  const [isFiltering, setIsFiltering] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const { sections, plans, canHaveMore } = useSections(group, filter, limit);
  const { renderRow, menu } = useLibraryRows(plans, group);

  const isFiltered = Boolean(filter.search?.trim() || filter.categoryId || filter.favoritesOnly);
  const change = (next: TemplateFilter) => {
    setFilter(next);
    setLimit(PAGE);
  };
  // Closing one of them also ends what it did, or the list would leave out things unseen.
  const toggleSearch = () => {
    if (isSearching) change({ ...filter, search: undefined });
    setIsSearching(!isSearching);
  };
  const toggleFilter = () => {
    if (isFiltering) change({ search: filter.search });
    setIsFiltering(!isFiltering);
  };
  const isTemplates = group === 'templates';

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
      <Glow />
      <View className="flex-row items-center gap-2 px-gutter pb-3 pt-[17px]">
        <IconButton
          variant="round"
          icon="arrow-back"
          label={t('common.back')}
          onPress={() => router.back()}
        />
        <Text
          variant="heading"
          accessibilityRole="header"
          numberOfLines={1}
          className="flex-1 pl-2"
        >
          {t(`library.${group}`)}
        </Text>
        {isAll ? null : (
          <IconButton
            variant="round"
            icon="search"
            label={t('library.all')}
            isOn={isSearching}
            onPress={toggleSearch}
          />
        )}
        <IconButton
          variant="round"
          icon="options-outline"
          label={t('library.filter')}
          isOn={isFiltering}
          onPress={toggleFilter}
        />
        {isTemplates ? <LibraryMenu filter={filter} /> : null}
      </View>
      {isSearching ? (
        <View className="pb-3">
          <SearchField
            autoFocus
            value={filter.search ?? ''}
            label={t(isAll ? 'library.searchAll' : 'library.all')}
            onChange={(search) => change({ ...filter, search })}
          />
        </View>
      ) : null}
      {isFiltering ? (
        <View className="pb-3">
          <FilterChips
            filter={filter}
            onChange={change}
            categories={categories}
            hasFavorites={isTemplates}
          />
        </View>
      ) : null}
      <SectionList
        // A new list for each search, so that it opens at its first result.
        key={JSON.stringify(filter)}
        sections={sections}
        keyExtractor={({ kind, id }) => `${kind} ${id}`}
        renderItem={({ item }) => <>{renderRow(item)}</>}
        renderSectionHeader={({ section: { title } }) =>
          title ? (
            <Text variant="label" accessibilityRole="header" className="px-gutter pb-1 pt-3">
              {title}
            </Text>
          ) : null
        }
        stickySectionHeadersEnabled={false}
        initialNumToRender={15}
        onEndReachedThreshold={1}
        onEndReached={() => {
          if (canHaveMore) setLimit(limit + PAGE);
        }}
        ListHeaderComponent={isTemplates && !isFiltered && sections.length > 0 ? ReadyBanner : null}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="grow"
        contentContainerStyle={{ paddingBottom: space }}
        ListEmptyComponent={
          isFiltered ? (
            <EmptyState
              icon="search-outline"
              title={t('library.noMatch.title')}
              body={t('library.noResults.body')}
            >
              <Button
                label={t('library.noResults.clear')}
                variant="secondary"
                onPress={() => change({})}
              />
            </EmptyState>
          ) : (
            <EmptyGroup group={group} />
          )
        }
      />
      <BarFade />
      <FloatingButton
        label={t(isTemplates ? 'library.new' : 'own.new')}
        onPress={() =>
          isTemplates
            ? router.push('/template/new')
            : router.push({ pathname: '/activity/new', params: { from: 'library' } })
        }
      />
      {menu}
    </View>
  );
}

const NO_PLANS: ActivitySummary[] = [];

function useSections(group: LibraryGroup, filter: TemplateFilter, limit: number) {
  const { t, language } = useI18n();
  const { now, timeZone, describeDay } = useDescribePlan();
  const planned = usePlans(filter);
  const templates = useTemplates(filter);
  // Read only where they are shown: there can be thousands.
  const finished = useDone(filter, group === 'done' || group === 'all' ? limit : 0);

  const plans = useMemo(
    () =>
      group === 'templates' || group === 'done'
        ? NO_PLANS
        : plansIn(group === 'all' ? 'scheduled' : group, planned, now),
    [group, planned, now],
  );
  const shown = useMemo(() => [...plans, ...finished], [plans, finished]);

  const today = toWallTime(now, timeZone);
  const titleOf = (key: PlanSection['key']) => {
    if (key === 'notFinished') return t('today.notFinished.title');
    if (key === 'today') return t('plan.today');
    if (key === 'tomorrow') return t('plan.tomorrow');
    const first = `${key}-01`;
    const isThisYear = key.slice(0, 4) === today.slice(0, 4);
    return (isThisYear ? formatMonthName : formatMonth)(first, language);
  };

  const sections: Section[] = [];
  if (group === 'repeats') {
    if (plans.length > 0) sections.push({ key: 'repeats', data: plans.map(planItem) });
  } else {
    for (const { key, data } of groupPlans(plans, now, timeZone)) {
      sections.push({ key, title: titleOf(key), data: data.map(planItem) });
    }
  }
  if ((group === 'templates' || group === 'all') && templates.length > 0) {
    sections.push({
      key: 'templates',
      title: group === 'all' ? t('library.templates') : undefined,
      data: templates.map(templateItem),
    });
  }
  groupByDay(finished, timeZone).forEach(({ date, data }) =>
    sections.push({
      key: `done ${date}`,
      title: group === 'all' ? `${t('library.done')} · ${describeDay(date)}` : describeDay(date),
      data: data.map(planItem),
    }),
  );
  return { sections, plans: shown, canHaveMore: limit > 0 && finished.length === limit };
}

const EMPTY = {
  scheduled: ['calendar-outline', 'library.scheduled.empty.title', 'library.scheduled.empty.body'],
  events: ['star-outline', 'event.empty.title', 'event.empty.body'],
  repeats: ['repeat', 'library.repeats.empty.title', 'routines.empty.body'],
  templates: ['bookmark-outline', 'library.empty.title', 'library.empty.body'],
  done: ['checkmark-circle-outline', 'library.done.empty.title', 'library.done.empty.body'],
  all: ['library-outline', 'library.nothing.title', 'library.nothing.body'],
} as const satisfies Record<
  LibraryGroup,
  readonly [ComponentProps<typeof EmptyState>['icon'], string, string]
>;

function EmptyGroup({ group }: { group: LibraryGroup }) {
  const { t } = useI18n();
  const router = useRouter();
  const importFiles = useImportFiles();
  const [icon, title, body] = EMPTY[group];
  return (
    <EmptyState icon={icon} title={t(title)} body={t(body)}>
      {group === 'templates' ? (
        <>
          <Button
            label={t('library.new')}
            icon="add"
            onPress={() => router.push('/template/new')}
          />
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
        </>
      ) : null}
    </EmptyState>
  );
}
