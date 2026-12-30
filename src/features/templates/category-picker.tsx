import { View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { useI18n } from '@/i18n/use-i18n';

import {
  categoriesOf,
  DEFAULT_CATEGORY_ID,
  toggleCategory,
  type CategoryChoice,
} from './category-choice';
import { CategoryIcon } from './category-icon';
import { useCategories } from './use-categories';

type CategoryPickerProps = {
  value: CategoryChoice;
  onChange: (choice: Required<CategoryChoice>) => void;
};

/** One or more categories, with numbers that show which was chosen first. */
export function CategoryPicker({ value, onChange }: CategoryPickerProps) {
  const { t } = useI18n();
  const { categories } = useCategories();
  const chosen = categoriesOf(value);
  return (
    <View className="gap-3">
      <Text variant="detail">{t('editor.categoriesHint')}</Text>
      <View className="flex-row flex-wrap gap-2">
        {categories.map(({ id, label, icon, color }) => {
          const place = chosen.indexOf(id);
          return (
            <Chip
              key={id}
              label={label}
              selected={place >= 0}
              // As wide as the icon that it replaces, so that the others don't move under the finger.
              number={place >= 0 && id !== DEFAULT_CATEGORY_ID ? place + 1 : undefined}
              onPress={() => onChange(toggleCategory(value, id))}
              icon={<CategoryIcon icon={icon} color={color} size={16} />}
            />
          );
        })}
      </View>
    </View>
  );
}
