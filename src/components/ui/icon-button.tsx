import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

type IconButtonProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  /** For screen readers. */
  label: string;
  onPress: () => void;
};

/** A button with only an icon, for headers. */
export function IconButton({ icon, label, onPress }: IconButtonProps) {
  const themeColors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="h-touch w-touch items-center justify-center active:opacity-60"
    >
      <Ionicons name={icon} size={22} color={themeColors.ink} accessible={false} />
    </Pressable>
  );
}
