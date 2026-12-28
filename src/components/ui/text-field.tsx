import { TextInput, View, type TextInputProps } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { Text } from './text';

type TextFieldProps = TextInputProps & { label: string; error?: string };

export function TextField({ label, error, ...props }: TextFieldProps) {
  const themeColors = useThemeColors();
  return (
    <View>
      <Text variant="label" className="mb-1">
        {label}
      </Text>
      <TextInput
        accessibilityLabel={error ? `${label}. ${error}` : label}
        selectionColor={themeColors.accent}
        placeholderTextColor={themeColors['ink-muted']}
        className={`min-h-touch rounded-card border bg-surface px-4 py-3 text-body text-ink ${
          error ? 'border-danger' : 'border-line'
        }`}
        {...props}
      />
      {error ? (
        <Text variant="label" tone="danger" className="mt-1">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
