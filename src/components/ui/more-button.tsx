import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { Text } from './text';

type MoreButtonProps = { label: string; isOpen: boolean; onPress: () => void };

/** Opens and closes text that not everyone needs. */
export function MoreButton({ label, isOpen, onPress }: MoreButtonProps) {
  const themeColors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: isOpen }}
      onPress={onPress}
      className="min-h-touch flex-row items-center gap-2 active:opacity-60"
    >
      <Text variant="label" tone="accent" className="flex-1">
        {label}
      </Text>
      <Ionicons
        name={isOpen ? 'chevron-up' : 'chevron-down'}
        size={18}
        color={themeColors.accent}
        accessible={false}
      />
    </Pressable>
  );
}
