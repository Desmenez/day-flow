import { Pressable } from 'react-native';

import { Text } from './text';

type ButtonProps = { label: string; onPress: () => void };

export function Button({ label, onPress }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-touch items-center justify-center rounded-full bg-accent px-6 active:opacity-80"
    >
      <Text className="font-semibold text-on-accent">{label}</Text>
    </Pressable>
  );
}
