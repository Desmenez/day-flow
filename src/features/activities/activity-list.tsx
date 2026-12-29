import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { gradient, stop } from '@/components/ui/gradients';
import { Appear } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import type { ActivitySummary } from '@/db/repositories/activity-repository';
import type { Night } from '@/features/calendar/night';
import { categoryColor, CategoryBadge } from '@/features/templates/category-badge';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';

export type RowDetail = {
  text: string;
  tone?: ComponentProps<typeof Text>['tone'];
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** For activities that need no more attention. */
  isFaded?: boolean;
  /** For what was missed or skipped: only the outline of its badge. */
  isHollow?: boolean;
  /** Started and not finished yet. */
  isRunning?: boolean;
  /** For one that passes midnight: what happens on the other day. */
  night?: Night;
};

type ActivityListProps = {
  title: string;
  activities: ActivitySummary[];
  categories: ReadonlyMap<string, LabelledCategory>;
  /** The line above each title. */
  describe: (activity: ActivitySummary) => RowDetail;
  /** How many rows are above this list. They appear one after another. */
  startIndex?: number;
};

/** A titled group of activities on a line. Tapping one opens it. */
export function ActivityList({
  title,
  activities,
  categories,
  describe,
  startIndex = 0,
}: ActivityListProps) {
  if (activities.length === 0) return null;
  return (
    <View className="pb-4">
      <Text variant="title" accessibilityRole="header" className="px-gutter pb-1 pt-2">
        {title}
      </Text>
      <Timeline>
        {activities.map((activity, index) => (
          <Appear key={activity.id} index={startIndex + index}>
            <ActivityRow
              activity={activity}
              category={categories.get(activity.categoryId)}
              detail={describe(activity)}
            />
          </Appear>
        ))}
      </Timeline>
    </View>
  );
}

/** The line that connects the rows in it. */
export function Timeline({ children }: { children: ReactNode }) {
  return (
    <View>
      {/* Behind the middle of the badges: half of 52, and half of the line itself. */}
      <View className="absolute bottom-5 left-gutter top-5 ml-[24.5px] w-[3px] bg-line" />
      {children}
    </View>
  );
}

type ActivityRowProps = {
  activity: ActivitySummary;
  category?: LabelledCategory;
  detail: RowDetail;
  /** What the row is on. */
  on?: 'canvas' | 'surface';
};

export function ActivityRow({ activity, category, detail, on = 'canvas' }: ActivityRowProps) {
  const router = useRouter();
  const themeColors = useThemeColors();
  const { night } = detail;
  const fill = categoryColor(activity.color ?? category?.color, themeColors);
  const tail = (
    // Covers the line of the day, and disappears towards the other day.
    <View
      className={`w-2.5 self-center ${on === 'canvas' ? 'bg-canvas' : 'bg-surface'} ${night?.side === 'before' ? '-mt-[7px] h-6' : '-mb-[7px] min-h-6 flex-1 rounded-b-full'}`}
      style={gradient(
        `linear-gradient(to ${night?.side === 'before' ? 'top' : 'bottom'}, ${stop(fill, 1, 0)}, ${stop(fill, 0.1, 100)})`,
      )}
    />
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[activity.title, detail.text, night?.text].filter(Boolean).join(', ')}
      onPress={() => router.push({ pathname: '/activity/[id]', params: { id: activity.id } })}
      className="flex-row items-center gap-4 px-gutter py-[7px] active:opacity-60"
    >
      <View className="self-stretch">
        {night?.side === 'before' ? tail : null}
        <View className={night ? '' : 'flex-1 justify-center'}>
          <CategoryBadge
            icon={activity.icon ?? category?.icon}
            color={activity.color ?? category?.color}
            isHollow={detail.isHollow}
            isRunning={detail.isRunning}
          />
        </View>
        {night?.side === 'after' ? tail : null}
      </View>
      <View className="flex-1">
        <View className="flex-row items-center gap-1">
          {detail.icon ? (
            <Ionicons
              name={detail.icon}
              size={16}
              color={themeColors[detail.tone === 'danger' ? 'danger' : 'ink-muted']}
              accessible={false}
            />
          ) : null}
          <Text variant="label" tone={detail.tone} className="flex-1">
            {detail.text}
          </Text>
        </View>
        <Text variant="strong" tone={detail.isFaded ? 'muted' : 'ink'} numberOfLines={2}>
          {activity.title}
        </Text>
        {night ? (
          <View
            className="mt-1 flex-row items-center gap-1.5 self-start rounded-full px-2.5 py-0.5"
            style={{ backgroundColor: `${fill}33` }}
          >
            <Ionicons
              name={night.side === 'after' ? 'moon' : 'arrow-up'}
              size={14}
              color={fill}
              accessible={false}
            />
            <Text variant="label" tone="ink" className="shrink">
              {night.text}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}
