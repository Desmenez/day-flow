import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { CategoryIcon } from '@/features/templates/category-icon';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';

export type RowDetail = {
  text: string;
  tone?: ComponentProps<typeof Text>['tone'];
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** For activities that need no more attention. */
  isFaded?: boolean;
};

type ActivityListProps = {
  title: string;
  activities: ActivitySummary[];
  categories: ReadonlyMap<string, LabelledCategory>;
  /** The line under each title. */
  describe: (activity: ActivitySummary) => RowDetail;
};

/** A titled group of activities. Tapping one opens it. */
export function ActivityList({ title, activities, categories, describe }: ActivityListProps) {
  if (activities.length === 0) return null;
  return (
    <View className="pb-4">
      <Text variant="label" accessibilityRole="header" className="px-gutter pb-1 pt-2">
        {title}
      </Text>
      {activities.map((activity) => (
        <ActivityRow
          key={activity.id}
          activity={activity}
          category={categories.get(activity.categoryId)}
          detail={describe(activity)}
        />
      ))}
    </View>
  );
}

type ActivityRowProps = {
  activity: ActivitySummary;
  category?: LabelledCategory;
  detail: RowDetail;
};

export function ActivityRow({ activity, category, detail }: ActivityRowProps) {
  const router = useRouter();
  const themeColors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${activity.title}, ${detail.text}`}
      onPress={() => router.push({ pathname: '/activity/[id]', params: { id: activity.id } })}
      className="flex-row items-center gap-4 px-gutter py-3 active:bg-surface"
    >
      <CategoryIcon
        icon={activity.icon ?? category?.icon}
        color={activity.color ?? category?.color}
      />
      <View className="flex-1">
        <Text variant="strong" tone={detail.isFaded ? 'muted' : 'ink'} numberOfLines={2}>
          {activity.title}
        </Text>
        <View className="flex-row items-center gap-1">
          {detail.icon ? (
            <Ionicons
              name={detail.icon}
              size={16}
              color={themeColors[detail.tone === 'danger' ? 'danger' : 'ink-muted']}
              accessible={false}
            />
          ) : null}
          <Text variant="detail" tone={detail.tone} className="flex-1">
            {detail.text}
          </Text>
        </View>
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
