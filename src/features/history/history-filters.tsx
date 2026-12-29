import Ionicons from '@expo/vector-icons/Ionicons';
import { ScrollView, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { SearchField } from '@/components/ui/search-field';
import type { FinishedStatus, HistoryFilter } from '@/db/repositories/activity-repository';
import { CategoryIcon } from '@/features/templates/category-icon';
import { useCategories } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

type HistoryFiltersProps = { filter: HistoryFilter; onChange: (filter: HistoryFilter) => void };

const STATUSES = [
  { value: 'completed', icon: 'checkmark-circle-outline' },
  { value: 'skipped', icon: 'play-skip-forward-circle-outline' },
] as const satisfies { value: FinishedStatus; icon: string }[];

export function HistoryFilters({ filter, onChange }: HistoryFiltersProps) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const { categories } = useCategories();
  const { search = '', categoryId, status } = filter;

  return (
    <View className="gap-3 pb-3 pt-3">
      <SearchField
        value={search}
        label={t('history.search')}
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
          selected={!categoryId && !status}
          onPress={() => onChange({ search })}
        />
        {STATUSES.map(({ value, icon }) => (
          <Chip
            key={value}
            label={t(`calendar.${value}`)}
            selected={status === value}
            onPress={() => onChange({ ...filter, status: status === value ? undefined : value })}
            icon={<Ionicons name={icon} size={16} color={themeColors['ink-muted']} />}
          />
        ))}
        {categories.map(({ id, label, icon, color }) => (
          <Chip
            key={id}
            label={label}
            selected={id === categoryId}
            onPress={() => onChange({ ...filter, categoryId: id === categoryId ? undefined : id })}
            icon={<CategoryIcon icon={icon} color={color} size={16} />}
          />
        ))}
      </ScrollView>
    </View>
  );
}
