import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

type IconButtonProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  /** For screen readers. */
  label: string;
  onPress: () => void;
  isDisabled?: boolean;
  /** For a button that opens something on the same screen, and closes it again. */
  isOn?: boolean;
  /** `round` has its own background. `shade` is also clear on a photo. */
  variant?: 'plain' | 'round' | 'shade';
};

const BOXES = { plain: '', round: 'rounded-full bg-surface', shade: 'rounded-full bg-shade/75' };

/** A button with only an icon, for headers. */
export function IconButton({
  icon,
  label,
  onPress,
  isDisabled = false,
  isOn,
  variant = 'plain',
}: IconButtonProps) {
  const themeColors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, expanded: isOn }}
      disabled={isDisabled}
      onPress={onPress}
      className={`h-touch w-touch items-center justify-center active:opacity-60 ${isOn ? 'rounded-full bg-selected' : BOXES[variant]} ${
        isDisabled ? 'opacity-30' : ''
      }`}
    >
      <Ionicons
        name={icon}
        size={22}
        color={themeColors[isOn ? 'accent' : variant === 'shade' ? 'on-shade' : 'ink']}
        accessible={false}
      />
    </Pressable>
  );
}
