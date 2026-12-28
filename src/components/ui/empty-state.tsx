import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { View } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { Text } from './text';

type EmptyStateProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  body: string;
};

export function EmptyState({ icon, title, body }: EmptyStateProps) {
  const themeColors = useThemeColors();

  return (
    <View className="flex-1 items-center justify-center gap-1 px-6 pb-16">
      <Ionicons name={icon} size={36} color={themeColors['ink-muted']} accessible={false} />
      <Text variant="title" className="mt-3 text-center">
        {title}
      </Text>
      <Text className="text-center text-ink-muted">{body}</Text>
    </View>
  );
}
