import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/empty-state';
import { Appear, Fade, Glide } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import { CategoryBadge } from '@/features/templates/category-badge';
import { useCategories, type LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { formatDuration } from '@/utils/format-duration';

import { CaloriesCard } from './calories-card';
import { PeriodBar } from './period-bar';
import { sumOf, type CategoryTotals, type Period, type PlanShare } from './summary';
import { TimeRing } from './time-ring';
import { useSummary, useToday } from './use-summary';

/** What the user did in a week or a month: how long, what for, and the calories of their food. */
export function SummaryPage({ hasArrived }: { hasArrived: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const categories = useCategories().byId;
  const today = useToday();
  const [shown, setShown] = useState<{ period: Period; date?: string }>({ period: 'week' });
  const [chosen, setChosen] = useState<string>();
  const [viewed, setViewed] = useState(0);
  const [height, setHeight] = useState(0);
  const [cardTop, setCardTop] = useState<number>();
  const { period, date = today } = shown;
  const summary = useSummary(period, date);

  const minutes = sumOf(summary.minutes);
  const shownPeriod = `${period} ${summary.dates[0]}`;
  // Its graph grows once a good part of the card can be seen.
  const listed = hasArrived ? summary.categories : [];
  const isCardSeen = cardTop !== undefined && viewed + height > cardTop + 140;
  // Another week may not have it.
  const open = summary.categories.find(({ categoryId }) => categoryId === chosen);
  const choose = (id: string) => setChosen(id === open?.categoryId ? undefined : id);
  const times = (count: number) =>
    count === 1 ? t('summary.once') : t('summary.times', { count });

  return (
    <ScrollView
      contentContainerClassName="grow"
      onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}
      scrollEventThrottle={50}
      // Only the lowest place counts: a graph that was seen stays up.
      onScroll={({ nativeEvent }) => setViewed(Math.max(viewed, nativeEvent.contentOffset.y))}
      contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}
    >
      <PeriodBar
        period={period}
        date={date}
        today={today}
        onChange={(nextPeriod, next) =>
          setShown({ period: nextPeriod, date: next === today ? undefined : next })
        }
      />
      {summary.done === 0 ? (
        <EmptyState
          icon="pie-chart-outline"
          title={t('summary.empty.title')}
          body={t('summary.empty.body')}
        />
      ) : (
        <>
          <View className="py-4">
            <TimeRing
              period={shownPeriod}
              isSeen={hasArrived}
              parts={summary.categories.map(({ categoryId, minutes }) => ({
                id: categoryId,
                value: sumOf(minutes),
                category: categories.get(categoryId),
              }))}
              chosen={open?.categoryId}
              onChoose={choose}
              label={open ? nameOf(open, categories) : t('summary.timeSpent')}
              value={open ? sumOf(open.minutes) : minutes}
              format={(value) => formatDuration(value, t)}
              detail={
                open
                  ? times(open.done)
                  : t('today.progress', { done: summary.done, total: summary.total })
              }
            />
          </View>
          {listed.map((category, index) => {
            const { categoryId } = category;
            const own = sumOf(category.minutes);
            const share = minutes > 0 ? `${Math.round((own / minutes) * 100)}%` : '';
            return (
              <Appear key={`${shownPeriod} ${categoryId}`} index={index}>
                <CategoryRow
                  category={categories.get(categoryId)}
                  title={nameOf(category, categories)}
                  detail={[share, times(category.done)].filter(Boolean).join(' · ')}
                  time={formatDuration(own, t)}
                  isOpen={category === open}
                  isFaded={open !== undefined && category !== open}
                  onPress={() => choose(categoryId)}
                />
                {category === open ? (
                  <Appear>
                    <View className="mx-4 mb-2 overflow-hidden rounded-card bg-surface">
                      {category.plans.map((share) => (
                        <PlanLine
                          key={share.plan.key}
                          {...share}
                          categories={categories}
                          onPress={() =>
                            router.push({
                              pathname: '/summary',
                              params: { plan: share.plan.key, period, date },
                            })
                          }
                        />
                      ))}
                    </View>
                  </Appear>
                ) : null}
              </Appear>
            );
          })}
          {hasArrived ? (
            <Glide onLayout={({ nativeEvent }) => setCardTop(nativeEvent.layout.y)}>
              <Appear index={listed.length}>
                <CaloriesCard dates={summary.dates} totals={summary} isSeen={isCardSeen} />
              </Appear>
            </Glide>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const nameOf = (
  { categoryId }: CategoryTotals,
  categories: ReadonlyMap<string, LabelledCategory>,
) => categories.get(categoryId)?.label ?? categoryId;

type CategoryRowProps = {
  category?: LabelledCategory;
  title: string;
  detail: string;
  time: string;
  isOpen: boolean;
  isFaded: boolean;
  onPress: () => void;
};

function CategoryRow({
  category,
  title,
  detail,
  time,
  isOpen,
  isFaded,
  onPress,
}: CategoryRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, time, detail].join(', ')}
      accessibilityState={{ expanded: isOpen }}
      onPress={onPress}
      className="active:opacity-60"
    >
      <Fade isFaded={isFaded}>
        <View className="flex-row items-center gap-4 px-gutter py-[7px]">
          <CategoryBadge icon={category?.icon} color={category?.color} />
          <View className="flex-1">
            <Text variant="label">{detail}</Text>
            <Text variant="strong">{title}</Text>
          </View>
          <Text variant="strong">{time}</Text>
        </View>
      </Fade>
    </Pressable>
  );
}

type PlanLineProps = PlanShare & {
  categories: ReadonlyMap<string, LabelledCategory>;
  onPress: () => void;
};

function PlanLine({ plan, minutes, sharedWith, categories, onPress }: PlanLineProps) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const time = formatDuration(minutes, t);
  const shared =
    sharedWith.length > 0 &&
    t('summary.sharedTime', {
      time: formatDuration(sumOf(plan.minutes), t),
      categories: sharedWith.map((id) => categories.get(id)?.label ?? id).join(', '),
    });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[plan.title, time, shared].filter(Boolean).join(', ')}
      onPress={onPress}
      className="min-h-[54px] flex-row items-center gap-3 px-4 py-2 active:opacity-60"
    >
      <View className="flex-1">
        <Text variant="strong" numberOfLines={2}>
          {plan.title}
        </Text>
        {shared ? <Text variant="detail">{shared}</Text> : null}
      </View>
      <Text variant="detail">{time}</Text>
      <Ionicons
        name="chevron-forward"
        size={18}
        color={themeColors['ink-muted']}
        accessible={false}
      />
    </Pressable>
  );
}
