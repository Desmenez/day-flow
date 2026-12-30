import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/empty-state';
import { Glow } from '@/components/ui/gradients';
import { Appear, useCountUp, useHasArrived } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import { CategoryBadge, categoryColor } from '@/features/templates/category-badge';
import { useCategories } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { formatDuration } from '@/utils/format-duration';

import { CaloriesCard } from './calories-card';
import { DayBars } from './day-bars';
import { PageTitle } from './page-title';
import { sumOf, type Period } from './summary';
import { useDescribePeriod } from './use-describe-period';
import { useSummary, useToday } from './use-summary';

type PlanSummaryProps = { planKey: string; period: Period; date: string };

/** One plan in a week or a month: its calories, if it is food, and its time on each day. */
export function PlanSummary({ planKey, period, date }: PlanSummaryProps) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const themeColors = useThemeColors();
  const describePeriod = useDescribePeriod();
  const categories = useCategories().byId;
  const today = useToday();
  const { dates, plans } = useSummary(period, date);
  const plan = plans.find(({ key }) => key === planKey);
  const minutes = plan ? sumOf(plan.minutes) : 0;
  const hasArrived = useHasArrived();
  const shownMinutes = useCountUp(hasArrived ? minutes : 0);

  if (!plan) {
    return (
      <View className="flex-1 bg-canvas">
        <Glow />
        <PageTitle>{null}</PageTitle>
        <EmptyState
          icon="pie-chart-outline"
          title={t('summary.empty.title')}
          body={t('summary.empty.body')}
        />
      </View>
    );
  }

  const category = categories.get(plan.categoryId);
  const icon = plan.icon ?? category?.icon;
  const color = plan.color ?? category?.color;
  return (
    <View className="flex-1 bg-canvas">
      <Glow />
      <PageTitle>
        <CategoryBadge icon={icon} color={color} />
        <View className="flex-1">
          <Text variant="title" accessibilityRole="header" numberOfLines={2}>
            {plan.title}
          </Text>
          <Text variant="detail">{describePeriod(period, date, today)}</Text>
        </View>
      </PageTitle>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>
        <Appear>
          <CaloriesCard dates={dates} totals={plan} isSum isSeen={hasArrived} />
        </Appear>
        <Appear index={1}>
          <View className="mx-4 mt-3 gap-2 rounded-card bg-surface p-5 pb-4">
            <View
              accessible
              accessibilityLabel={`${t('summary.timeSpent')}: ${formatDuration(minutes, t)}`}
            >
              <Text variant="label">{t('summary.timeSpent')}</Text>
              <Text variant="display">{formatDuration(Math.round(shownMinutes), t)}</Text>
            </View>
            <DayBars
              dates={dates}
              values={plan.minutes}
              color={categoryColor(color, themeColors)}
              emptyColor={themeColors.line}
              tone="muted"
              height={110}
              isSeen={hasArrived}
              describe={(value) => formatDuration(value, t)}
            />
            <Text variant="detail">{t('summary.minutesEachDay')}</Text>
          </View>
        </Appear>
        <Appear index={2}>
          <View className="mx-4 mt-3 flex-row gap-3">
            <Tile
              icon="checkmark-circle"
              color={themeColors.accent}
              value={t('summary.doneOf', { done: plan.done, total: plan.total })}
              label={t('library.done')}
            />
            <Tile
              icon="time"
              color={themeColors['category-work']}
              value={formatDuration(Math.round(minutes / plan.done), t)}
              label={t('summary.eachTime')}
            />
          </View>
        </Appear>
      </ScrollView>
    </View>
  );
}

type TileProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  color: string;
  value: string;
  label: string;
};

function Tile({ icon, color, value, label }: TileProps) {
  return (
    <View accessible className="flex-1 gap-2 rounded-card bg-surface p-4">
      <Ionicons name={icon} size={24} color={color} accessible={false} />
      <View>
        <Text variant="title">{value}</Text>
        <Text variant="detail">{label}</Text>
      </View>
    </View>
  );
}
