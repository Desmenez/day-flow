import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { CategoryIcon } from '@/features/templates/category-icon';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';
import { formatMoment } from '@/utils/format-date';

type InProgressListProps = {
  activities: ActivitySummary[];
  categories: ReadonlyMap<string, LabelledCategory>;
};

export function InProgressList({ activities, categories }: InProgressListProps) {
  const { t, language } = useI18n();
  const router = useRouter();
  const timeZone = useTimeZone();
  const themeColors = useThemeColors();

  return (
    <View className="pb-2">
      <Text variant="label" accessibilityRole="header" className="px-gutter pb-1 pt-2">
        {t('activity.inProgress')}
      </Text>
      {activities.map((activity) => {
        const { id, title, totalItems, checkedItems, startedAt } = activity;
        const category = categories.get(activity.categoryId);
        const details = [
          totalItems > 0 && t('activity.progress', { checked: checkedItems, total: totalItems }),
          startedAt &&
            t('activity.startedAt', { time: formatMoment(startedAt, { language, timeZone }) }),
        ].filter(Boolean);
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={[title, ...details].join(', ')}
            onPress={() => router.push({ pathname: '/activity/[id]', params: { id } })}
            className="flex-row items-center gap-4 px-gutter py-3 active:bg-surface"
          >
            <CategoryIcon
              icon={activity.icon ?? category?.icon}
              color={activity.color ?? category?.color}
            />
            <View className="flex-1">
              <Text variant="strong" numberOfLines={2}>
                {title}
              </Text>
              <Text variant="detail">{details.join(' · ')}</Text>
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
