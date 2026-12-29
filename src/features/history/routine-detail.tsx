import { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { Text } from '@/components/ui/text';
import { useDatabaseQuery } from '@/db/use-database-query';
import { ActivityRow } from '@/features/activities/activity-list';
import { useDescribePlan } from '@/features/activities/use-describe-plan';
import { useCategories } from '@/features/templates/use-categories';
import { useI18n } from '@/i18n/use-i18n';

import { DateResults, RESULTS } from './date-results';
import { routines } from './history-store';
import { useDescribeRoutine } from './use-describe-routine';

/** How many more dates to read when the end of the list is near. */
const PAGE = 60;

/** One repeat: its pattern, its next dates and what became of the past ones. */
export function RoutineDetail({ seriesId }: { seriesId: string }) {
  const { t } = useI18n();
  const { now, describePlan } = useDescribePlan();
  const categories = useCategories().byId;
  const describe = useDescribeRoutine();
  const [limit, setLimit] = useState(PAGE);
  const routine = useDatabaseQuery(
    useCallback(() => routines.get(seriesId, now, limit), [seriesId, now, limit]),
  );

  if (!routine) {
    return (
      <EmptyState
        icon="help-circle-outline"
        title={t('routines.missing.title')}
        body={t('activity.missing.body')}
      />
    );
  }

  const { part, past, coming, isEnded } = routine;
  const timeOfPlan = (activity: (typeof coming)[number]) => {
    const plan = describePlan(activity);
    return plan ? `${plan.day}, ${plan.time}` : '';
  };
  return (
    <FlatList
      data={past}
      keyExtractor={({ activity }) => activity.id}
      renderItem={({ item: { activity, result } }) => (
        <ActivityRow
          activity={activity}
          category={categories.get(activity.categoryId)}
          detail={{
            text: `${t(RESULTS[result].label)} · ${timeOfPlan(activity)}`,
            icon: RESULTS[result].icon,
            isFaded: result !== 'done',
            isHollow: result !== 'done',
          }}
        />
      )}
      initialNumToRender={15}
      onEndReachedThreshold={1}
      onEndReached={() => {
        if (past.length === limit) setLimit(limit + PAGE);
      }}
      contentContainerClassName="pb-8"
      ListHeaderComponent={
        <>
          <View className="gap-3 px-gutter pb-4">
            <Text variant="heading" accessibilityRole="header">
              {part.title}
            </Text>
            <View>
              <Text>{describe(routine).pattern}</Text>
              {isEnded ? <Text tone="muted">{t('routines.ended')}</Text> : null}
            </View>
            <DateResults past={past} />
          </View>
          {coming.length > 0 ? (
            <View className="pb-4">
              <SectionTitle label={t('today.upcoming')} />
              {coming.map((activity) => (
                <ActivityRow
                  key={activity.id}
                  activity={activity}
                  category={categories.get(activity.categoryId)}
                  detail={{ text: timeOfPlan(activity) }}
                />
              ))}
              <Text variant="detail" className="px-gutter pt-1">
                {t('routines.howToChange')}
              </Text>
            </View>
          ) : null}
          {past.length > 0 ? <SectionTitle label={t('routines.past')} /> : null}
        </>
      }
    />
  );
}

function SectionTitle({ label }: { label: string }) {
  return (
    <Text variant="label" accessibilityRole="header" className="px-gutter pb-1 pt-2">
      {label}
    </Text>
  );
}
