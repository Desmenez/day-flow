import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { Text } from './text';

type StepperProps = {
  value: string;
  /** The name of the value, for screen readers. */
  label: string;
  lessLabel: string;
  moreLabel: string;
  /** Empty at the end of what can be chosen. */
  onLess?: () => void;
  onMore?: () => void;
  /** A tap on the value, to choose it exactly. */
  onPressValue?: () => void;
  /** Whether that opened something below. */
  isOpen?: boolean;
};

/** A value between − and +. */
export function Stepper({
  value,
  label,
  lessLabel,
  moreLabel,
  onLess,
  onMore,
  onPressValue,
  isOpen,
}: StepperProps) {
  const themeColors = useThemeColors();
  return (
    <View className="flex-row items-center gap-2 rounded-card bg-surface p-1.5">
      <StepButton icon="remove" label={lessLabel} onPress={onLess} />
      <Pressable
        accessibilityRole={onPressValue ? 'button' : 'text'}
        accessibilityLabel={`${label}, ${value}`}
        accessibilityState={isOpen === undefined ? undefined : { expanded: isOpen }}
        accessibilityLiveRegion="polite"
        disabled={!onPressValue}
        onPress={onPressValue}
        className="min-h-touch flex-1 flex-row items-center justify-center gap-1.5 active:opacity-60"
      >
        <Text variant="title" className="shrink text-center">
          {value}
        </Text>
        {onPressValue ? (
          <Ionicons
            name={isOpen ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={themeColors['ink-muted']}
            accessible={false}
          />
        ) : null}
      </Pressable>
      <StepButton icon="add" label={moreLabel} onPress={onMore} />
    </View>
  );
}

type StepButtonProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress?: () => void;
};

function StepButton({ icon, label, onPress }: StepButtonProps) {
  const themeColors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      className={`h-[52px] w-[52px] items-center justify-center rounded-full bg-selected active:opacity-60 ${
        onPress ? '' : 'opacity-40'
      }`}
    >
      <Ionicons name={icon} size={24} color={themeColors.accent} accessible={false} />
    </Pressable>
  );
}
