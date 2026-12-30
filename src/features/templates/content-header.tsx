import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { Template } from '@/db/repositories/template-repository';
import { useI18n } from '@/i18n/use-i18n';
import { formatDuration } from '@/utils/format-duration';

import { categoriesOf, type CategoryChoice } from './category-choice';
import { CategoryIcon } from './category-icon';
import { useCategories } from './use-categories';

type ContentHeaderProps = {
  content: Pick<
    Template,
    'title' | 'description' | 'categoryId' | 'icon' | 'color' | 'durationMinutes'
  > &
    CategoryChoice;
  tags?: string[];
};

/** The title and details above a template's or an activity's text. */
export function ContentHeader({ content, tags = [] }: ContentHeaderProps) {
  const { t } = useI18n();
  const { byId } = useCategories();
  const { title, description, durationMinutes } = content;

  return (
    <View className="gap-1 pb-6">
      <Text variant="display" accessibilityRole="header">
        {title}
      </Text>
      <View className="flex-row flex-wrap items-center gap-x-4 gap-y-1">
        {categoriesOf(content).map((id, index) => {
          const category = byId.get(id);
          // Its own icon and colour stand for the main category.
          const { icon, color } = index === 0 ? content : { icon: null, color: null };
          return (
            <View key={id} className="flex-row items-center gap-2">
              <CategoryIcon
                icon={icon ?? category?.icon}
                color={color ?? category?.color}
                size={18}
              />
              <Text variant="label">{category?.label}</Text>
            </View>
          );
        })}
        {durationMinutes === null ? null : (
          <Text variant="label">{formatDuration(durationMinutes, t)}</Text>
        )}
      </View>
      {tags.length > 0 ? (
        <Text variant="detail">{tags.map((tag) => `#${tag}`).join('  ')}</Text>
      ) : null}
      {description ? <Text className="mt-2">{description}</Text> : null}
    </View>
  );
}
