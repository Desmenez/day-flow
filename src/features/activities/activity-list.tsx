import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { CategoryIcon } from '@/features/templates/category-icon';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';

export type RowDetail = { text: string; tone?: ComponentProps<typeof Text>['tone'] };

type ActivityListProps = {
  title: string;
  activities: ActivitySummary[];
  categories: ReadonlyMap<string, LabelledCategory>;
  /** The line under each title. */
  describe: (activity: ActivitySummary) => RowDetail;
};

/** A titled group of activities. Tapping one opens it. */
export function ActivityList({ title, activities, categories, describe }: ActivityListProps) {
  const router = useRouter();
  const themeColors = useThemeColors();
  if (activities.length === 0) return null;

  return (
    <View className="pb-4">
      <Text variant="label" accessibilityRole="header" className="px-gutter pb-1 pt-2">
        {title}
      </Text>
      {activities.map((activity) => {
        const category = categories.get(activity.categoryId);
        const detail = describe(activity);
        return (
          <Pressable
            key={activity.id}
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
              <Text variant="strong" numberOfLines={2}>
                {activity.title}
              </Text>
              <Text variant="detail" tone={detail.tone}>
                {detail.text}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={themeColors['ink-muted']}
              accessible={false}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
