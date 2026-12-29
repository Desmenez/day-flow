import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { TemplateSummary } from '@/db/repositories/template-repository';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { formatDuration } from '@/utils/format-duration';

import { CategoryBadge } from './category-badge';
import type { LabelledCategory } from './use-categories';

type TemplateListItemProps = {
  template: TemplateSummary;
  category?: LabelledCategory;
  onPress: (id: string) => void;
};

export const TemplateListItem = memo(function TemplateListItem({
  template,
  category,
  onPress,
}: TemplateListItemProps) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const { id, title, durationMinutes, isFavorite, tags } = template;
  const details = [
    category?.label,
    durationMinutes === null ? undefined : formatDuration(durationMinutes, t),
    ...tags,
  ].filter(Boolean);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, ...details, isFavorite && t('template.favorite')]
        .filter(Boolean)
        .join(', ')}
      onPress={() => onPress(id)}
      className="flex-row items-center gap-4 px-gutter py-2 active:opacity-60"
    >
      <CategoryBadge
        icon={template.icon ?? category?.icon}
        color={template.color ?? category?.color}
      />
      <View className="flex-1">
        <Text variant="strong" numberOfLines={2}>
          {title}
        </Text>
        <Text variant="detail" numberOfLines={1}>
          {details.join(' · ')}
        </Text>
      </View>
      {isFavorite ? (
        <Ionicons name="star" size={18} color={themeColors.accent} accessible={false} />
      ) : null}
    </Pressable>
  );
});
