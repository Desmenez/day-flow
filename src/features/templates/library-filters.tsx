import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import type { TemplateFilter } from '@/db/repositories/template-repository';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { CategoryIcon } from './category-icon';
import type { LabelledCategory } from './use-categories';

type LibraryFiltersProps = {
  filter: TemplateFilter;
  onChange: (filter: TemplateFilter) => void;
  categories: LabelledCategory[];
};

export function LibraryFilters({ filter, onChange, categories }: LibraryFiltersProps) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const { search = '', categoryId, favoritesOnly = false } = filter;

  return (
    <View className="gap-3 pb-3">
      <View className="mx-gutter min-h-touch flex-row items-center gap-2 rounded-full border border-line bg-surface pl-4">
        <Ionicons name="search" size={20} color={themeColors['ink-muted']} accessible={false} />
        <TextInput
          value={search}
          onChangeText={(text) => onChange({ ...filter, search: text })}
          placeholder={t('library.search')}
          accessibilityLabel={t('library.search')}
          placeholderTextColor={themeColors['ink-muted']}
          selectionColor={themeColors.accent}
          returnKeyType="search"
          className="flex-1 py-2 text-body text-ink"
        />
        {search ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('library.clearSearch')}
            onPress={() => onChange({ ...filter, search: '' })}
            className="h-touch w-touch items-center justify-center"
          >
            <Ionicons name="close-circle" size={20} color={themeColors['ink-muted']} />
          </Pressable>
        ) : null}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-2 px-gutter py-1"
      >
        <Chip
          label={t('library.filter.all')}
          selected={!categoryId && !favoritesOnly}
          onPress={() => onChange({ search })}
        />
        <Chip
          label={t('library.filter.favorites')}
          selected={favoritesOnly}
          onPress={() => onChange({ ...filter, favoritesOnly: !favoritesOnly })}
          icon={<Ionicons name="star-outline" size={16} color={themeColors.accent} />}
        />
        {categories.map((category) => (
          <Chip
            key={category.id}
            label={category.label}
            selected={category.id === categoryId}
            onPress={() =>
              onChange({
                ...filter,
                categoryId: category.id === categoryId ? undefined : category.id,
              })
            }
            icon={<CategoryIcon icon={category.icon} color={category.color} size={16} />}
          />
        ))}
      </ScrollView>
    </View>
  );
}
