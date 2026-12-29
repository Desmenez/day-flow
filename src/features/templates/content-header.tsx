import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { Template } from '@/db/repositories/template-repository';
import { useI18n } from '@/i18n/use-i18n';
import { formatDuration } from '@/utils/format-duration';

import { CategoryIcon } from './category-icon';
import { useCategories } from './use-categories';

type ContentHeaderProps = {
  content: Pick<
    Template,
    'title' | 'description' | 'categoryId' | 'icon' | 'color' | 'durationMinutes'
  >;
  tags?: string[];
};

/** The title and details above a template's or an activity's text. */
export function ContentHeader({ content, tags = [] }: ContentHeaderProps) {
  const { t } = useI18n();
  const category = useCategories().byId.get(content.categoryId);
  const { title, description, durationMinutes } = content;
  const details = [
    category?.label,
    durationMinutes === null ? undefined : formatDuration(durationMinutes, t),
  ].filter(Boolean);

  return (
    <View className="gap-1 pb-6">
      <Text variant="display" accessibilityRole="header">
        {title}
      </Text>
      <View className="flex-row items-center gap-2">
        <CategoryIcon
          icon={content.icon ?? category?.icon}
          color={content.color ?? category?.color}
          size={18}
        />
        <Text variant="label">{details.join(' · ')}</Text>
      </View>
      {tags.length > 0 ? (
        <Text variant="detail">{tags.map((tag) => `#${tag}`).join('  ')}</Text>
      ) : null}
      {description ? <Text className="mt-2">{description}</Text> : null}
    </View>
  );
}
