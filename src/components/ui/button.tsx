import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps } from 'react';
import { Pressable } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { PressScale } from './motion';
import { Text } from './text';

/** `next` and `shade` are for the card of the next activity, without and with a photo. */
const LOOKS = {
  primary: { box: 'bg-accent', tone: 'on-accent', icon: 'on-accent' },
  secondary: { box: 'bg-selected', tone: 'ink', icon: 'accent' },
  next: { box: 'bg-next-button', tone: 'on-next-button', icon: 'on-next-button' },
  shade: { box: 'bg-shade-accent', tone: 'on-shade-accent', icon: 'on-shade-accent' },
} as const;

type ButtonProps = {
  label: string;
  /** For screen readers, if the label alone isn't clear. */
  accessibilityLabel?: string;
  onPress: () => void;
  icon?: ComponentProps<typeof Ionicons>['name'];
  variant?: keyof typeof LOOKS;
  /** For the main actions of a screen. */
  isLarge?: boolean;
  disabled?: boolean;
};

/** Fills the width it is given. Beside something else, put it in a View with `flex-1`. */
export function Button({
  label,
  accessibilityLabel = label,
  onPress,
  icon,
  variant = 'primary',
  isLarge = false,
  disabled = false,
}: ButtonProps) {
  const themeColors = useThemeColors();
  const look = LOOKS[variant];
  const [isPressed, setIsPressed] = useState(false);

  return (
    <PressScale isPressed={isPressed}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => setIsPressed(true)}
        onPressOut={() => setIsPressed(false)}
        className={`flex-row items-center justify-center gap-2 rounded-full px-6 py-2 active:opacity-70 ${
          isLarge ? 'min-h-[60px]' : 'min-h-[52px]'
        } ${look.box} ${disabled ? 'opacity-40' : ''}`}
      >
        {/* As wide as the button. A box as wide as its words cuts off some Thai ones. */}
        <Text variant="strong" tone={look.tone} className="shrink grow text-center">
          {icon ? (
            <>
              <Ionicons name={icon} size={18} color={themeColors[look.icon]} />
              {'  '}
            </>
          ) : null}
          {label}
        </Text>
      </Pressable>
    </PressScale>
  );
}
