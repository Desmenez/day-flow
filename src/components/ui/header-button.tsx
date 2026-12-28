import { Pressable } from 'react-native';

import { Text } from './text';

/** A button with words in the header, such as Save. */
export function HeaderButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-touch min-w-[48px] items-center justify-center px-2 active:opacity-60"
    >
      <Text variant="strong" tone="accent">
        {label}
      </Text>
    </Pressable>
  );
}
