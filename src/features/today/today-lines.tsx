import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { Glide } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { categoryColor, filledIcon } from '@/features/templates/category-badge';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { ActivitySheet } from './activity-sheet';
import type { DayProgress } from './day-progress';
import { useDescribeToday } from './use-describe-today';
import type { Finishing } from './use-finishing';

type Categories = ReadonlyMap<string, LabelledCategory>;

type TodayLinesProps = {
  /** Of earlier days, and started and left, or overdue. */
  fromEarlierDays: readonly ActivitySummary[];
  /** Activities of several days that go on today, with their day. */
  trips: readonly { activity: ActivitySummary; text: string }[];
  /** The first event after today, and when it is, such as "in 3 days". */
  event?: { activity: ActivitySummary; until: string };
  progress: DayProgress;
  /** Completed or skipped today, also plans of other days. */
  finished: readonly ActivitySummary[];
  categories: Categories;
  finishing: Finishing;
};

/** What isn't next but has to be known: a line for each, so that a long list never hides it. */
export function TodayLines({
  fromEarlierDays,
  trips,
  event,
  progress,
  finished,
  categories,
  finishing,
}: TodayLinesProps) {
  const { t } = useI18n();
  const router = useRouter();
  const themeColors = useThemeColors();
  const { describeNotFinished, describeFinished } = useDescribeToday();
  const [opened, setOpened] = useState<'earlier' | 'finished'>();
  const close = () => setOpened(undefined);
  // Otherwise, undoing the last one later would open the list again.
  if (opened === 'earlier' && fromEarlierDays.length === 0) close();
  const { done, total } = progress;
  const showsDone = total > 0 || finished.length > 0;
  if (fromEarlierDays.length === 0 && trips.length === 0 && !event && !showsDone) return null;

  return (
    <Glide style={{ marginHorizontal: 14, marginVertical: 12 }}>
      <View className="overflow-hidden rounded-card bg-surface">
        {fromEarlierDays.length > 0 ? (
          <Line
            icon="alert-circle-outline"
            color={themeColors.danger}
            title={t('today.fromEarlierDays', { count: fromEarlierDays.length })}
            onPress={() => setOpened('earlier')}
          />
        ) : null}
        {trips.map(({ activity, text }) => {
          const category = categories.get(activity.categoryId);
          return (
            <Line
              key={activity.id}
              icon={filledIcon(activity.icon ?? category?.icon)}
              color={categoryColor(activity.color ?? category?.color, themeColors)}
              title={activity.title}
              detail={text}
              onPress={() =>
                router.push({ pathname: '/activity/[id]', params: { id: activity.id } })
              }
            />
          );
        })}
        {event ? (
          <Line
            icon="star"
            color={themeColors.accent}
            label={t('event.next')}
            title={event.activity.title}
            side={event.until}
            onPress={() => router.push('/events')}
          />
        ) : null}
        {showsDone ? (
          <Line
            icon={done > 0 ? 'checkmark-circle' : 'ellipse-outline'}
            color={themeColors[done > 0 ? 'accent' : 'ink-muted']}
            title={total > 0 ? t('today.progress', { done, total }) : t('today.done')}
            onPress={finished.length > 0 ? () => setOpened('finished') : undefined}
          />
        ) : null}
      </View>
      {opened === 'earlier' && fromEarlierDays.length > 0 ? (
        <ActivitySheet
          title={t('today.notFinished.title')}
          hint={t('today.notFinished.hint')}
          activities={fromEarlierDays}
          categories={categories}
          describe={describeNotFinished}
          finishing={finishing}
          canSkipAll
          onClose={close}
        />
      ) : null}
      {opened === 'finished' && finished.length > 0 ? (
        <ActivitySheet
          title={t('today.done')}
          activities={finished}
          categories={categories}
          describe={describeFinished}
          onClose={close}
        />
      ) : null}
    </Glide>
  );
}

type LineProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  color: string;
  /** What it is, for screen readers. */
  label?: string;
  title: string;
  detail?: string;
  /** At the end of the line. */
  side?: string;
  onPress?: () => void;
};

function Line({ icon, color, label, title, detail, side, onPress }: LineProps) {
  const themeColors = useThemeColors();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[label, title, detail, side].filter(Boolean).join(', ')}
      disabled={!onPress}
      onPress={onPress}
      className="min-h-[54px] flex-row items-center gap-3 px-4 py-2 active:opacity-60"
    >
      <Ionicons name={icon} size={22} color={color} accessible={false} />
      <View className="flex-1">
        <Text variant="strong" numberOfLines={1}>
          {title}
        </Text>
        {detail ? <Text variant="detail">{detail}</Text> : null}
      </View>
      {side ? (
        <Text variant="label" className="max-w-[40%] text-right">
          {side}
        </Text>
      ) : null}
      {onPress ? (
        <Ionicons
          name="chevron-forward"
          size={18}
          color={themeColors['ink-muted']}
          accessible={false}
        />
      ) : null}
    </Pressable>
  );
}
