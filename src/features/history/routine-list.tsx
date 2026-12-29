import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { Text } from '@/components/ui/text';
import { useDatabaseQuery } from '@/db/use-database-query';
import { CategoryIcon } from '@/features/templates/category-icon';
import { useCategories, type LabelledCategory } from '@/features/templates/use-categories';
import { useNow } from '@/hooks/use-now';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { DateResults, useDescribeResults } from './date-results';
import { routines } from './history-store';
import type { Routine } from './routines';
import { useDescribeRoutine } from './use-describe-routine';

/** Every repeat, with its next date and how it is going. Ended ones are folded at the end. */
export function RoutineList() {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const now = useNow();
  const categories = useCategories().byId;
  const describe = useDescribeRoutine();
  const all = useDatabaseQuery(useCallback(() => routines.list(now), [now]));
  const [showsEnded, setShowsEnded] = useState(false);
  const ended = all.filter(({ isEnded }) => isEnded);

  const row = (routine: Routine) => (
    <RoutineRow
      key={routine.seriesId}
      routine={routine}
      category={categories.get(routine.part.categoryId)}
      text={describe(routine)}
    />
  );

  if (all.length === 0) {
    return (
      <EmptyState icon="repeat" title={t('routines.empty.title')} body={t('routines.empty.body')} />
    );
  }
  return (
    <FlatList
      data={all.filter(({ isEnded }) => !isEnded)}
      keyExtractor={({ seriesId }) => seriesId}
      renderItem={({ item }) => row(item)}
      contentContainerClassName="pb-8 pt-2"
      ListFooterComponent={
        ended.length > 0 ? (
          <View>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showsEnded }}
              onPress={() => setShowsEnded(!showsEnded)}
              className="min-h-touch flex-row items-center gap-2 px-gutter active:opacity-60"
            >
              <Text variant="label" className="flex-1">
                {t('routines.endedCount', { count: ended.length })}
              </Text>
              <Ionicons
                name={showsEnded ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={themeColors['ink-muted']}
                accessible={false}
              />
            </Pressable>
            {showsEnded ? ended.map(row) : null}
          </View>
        ) : null
      }
    />
  );
}

type RoutineRowProps = {
  routine: Routine;
  category?: LabelledCategory;
  text: { pattern: string; next: string };
};

function RoutineRow({ routine, category, text: { pattern, next } }: RoutineRowProps) {
  const router = useRouter();
  const themeColors = useThemeColors();
  const describeResults = useDescribeResults();
  const { seriesId, part, past, isEnded } = routine;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[part.title, pattern, next, describeResults(past)].join(', ')}
      onPress={() => router.push({ pathname: '/routine/[id]', params: { id: seriesId } })}
      className="flex-row gap-4 px-gutter py-3 active:bg-surface"
    >
      <CategoryIcon icon={part.icon ?? category?.icon} color={part.color ?? category?.color} />
      <View className="flex-1 gap-1">
        <Text variant="strong" tone={isEnded ? 'muted' : 'ink'} numberOfLines={2}>
          {part.title}
        </Text>
        <Text variant="detail">{pattern}</Text>
        {isEnded ? null : <Text variant="detail">{next}</Text>}
        <DateResults past={past} />
      </View>
      <Ionicons
        name="chevron-forward"
        size={18}
        color={themeColors['ink-muted']}
        accessible={false}
      />
    </Pressable>
  );
}
