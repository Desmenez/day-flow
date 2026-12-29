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
  disabled?: boolean;
};

/** Fills the width it is given. Beside something else, put it in a View with `flex-1`. */
export function Button({
  label,
  onPress,
  icon,
  variant = 'primary',
  disabled = false,
}: ButtonProps) {
  const themeColors = useThemeColors();
  const isPrimary = variant === 'primary';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-touch flex-row items-center justify-center gap-2 rounded-full px-6 py-2 active:opacity-70 ${
        isPrimary ? 'bg-accent' : 'border border-line bg-surface'
      } ${disabled ? 'opacity-40' : ''}`}
    >
      {/* As wide as the button. A box as wide as its words cuts off some Thai ones. */}
      <Text
        variant="strong"
        tone={isPrimary ? 'on-accent' : 'ink'}
        className="shrink grow text-center"
      >
        {icon ? (
          <>
            <Ionicons
              name={icon}
              size={18}
              color={themeColors[isPrimary ? 'on-accent' : 'accent']}
            />
            {'  '}
          </>
        ) : null}
        {label}
      </Text>
    </Pressable>
  );
}
