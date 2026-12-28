import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { Text } from './text';

type ButtonProps = {
  label: string;
  onPress: () => void;
  icon?: ComponentProps<typeof Ionicons>['name'];
  variant?: 'primary' | 'secondary';
};

export function Button({ label, onPress, icon, variant = 'primary' }: ButtonProps) {
  const themeColors = useThemeColors();
  const isPrimary = variant === 'primary';

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={`min-h-touch flex-row items-center justify-center gap-2 rounded-full px-6 py-2 active:opacity-70 ${
        isPrimary ? 'bg-accent' : 'border border-line bg-surface'
      }`}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={20}
          color={themeColors[isPrimary ? 'on-accent' : 'accent']}
          accessible={false}
        />
      ) : null}
      <Text variant="strong" tone={isPrimary ? 'on-accent' : 'ink'}>
        {label}
      </Text>
    </Pressable>
  );
}
