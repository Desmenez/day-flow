import Ionicons from '@expo/vector-icons/Ionicons';
import { ScrollView, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { SearchField } from '@/components/ui/search-field';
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
      <SearchField
        value={search}
        label={t('library.search')}
        onChange={(text) => onChange({ ...filter, search: text })}
      />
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
