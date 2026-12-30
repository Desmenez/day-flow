import { Pressable } from 'react-native';

import { Text } from './text';

type HeaderButtonProps = { label: string; onPress: () => void; disabled?: boolean };

/** A button with only words, in the header or at the end of a line, such as Save. */
export function HeaderButton({ label, onPress, disabled = false }: HeaderButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-touch min-w-[48px] items-center justify-center px-2 active:opacity-60 ${
        disabled ? 'opacity-40' : ''
      }`}
    >
      <Text variant="strong" tone="accent">
        {label}
      </Text>
    </Pressable>
  );
}
