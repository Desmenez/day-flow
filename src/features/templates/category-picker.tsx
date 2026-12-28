import { View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { useI18n } from '@/i18n/use-i18n';

import { CategoryIcon } from './category-icon';
import { useCategories } from './use-categories';

type CategoryPickerProps = { value: string; onChange: (categoryId: string) => void };

export function CategoryPicker({ value, onChange }: CategoryPickerProps) {
  const { t } = useI18n();
  const { categories } = useCategories();
  return (
    <View>
      <Text variant="label" className="mb-2">
        {t('editor.field.category')}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {categories.map(({ id, label, icon, color }) => (
          <Chip
            key={id}
            label={label}
            selected={id === value}
            onPress={() => onChange(id)}
            icon={<CategoryIcon icon={icon} color={color} size={16} />}
          />
        ))}
      </View>
    </View>
  );
}
