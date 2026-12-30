import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, TextInput, View } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

type SearchFieldProps = {
  value: string;
  /** Shown while it is empty, and read by screen readers. */
  label: string;
  onChange: (value: string) => void;
  /** Opens the keyboard at once. */
  autoFocus?: boolean;
};

export function SearchField({ value, label, onChange, autoFocus }: SearchFieldProps) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  return (
    <View className="mx-gutter min-h-touch flex-row items-center gap-2 rounded-full border border-line bg-surface pl-4">
      <Ionicons name="search" size={20} color={themeColors['ink-muted']} accessible={false} />
      <TextInput
        value={value}
        autoFocus={autoFocus}
        onChangeText={onChange}
        placeholder={label}
        accessibilityLabel={label}
        placeholderTextColor={themeColors['ink-muted']}
        selectionColor={themeColors.accent}
        returnKeyType="search"
        className="flex-1 py-2 text-body text-ink"
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('library.clearSearch')}
          onPress={() => onChange('')}
          className="h-touch w-touch items-center justify-center"
        >
          <Ionicons name="close-circle" size={20} color={themeColors['ink-muted']} />
        </Pressable>
      ) : null}
    </View>
  );
}
