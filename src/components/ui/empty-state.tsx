import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { View } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { Text } from './text';

type EmptyStateProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  body: string;
  /** Buttons that help the user move on. */
  children?: ReactNode;
};

export function EmptyState({ icon, title, body, children }: EmptyStateProps) {
  const themeColors = useThemeColors();

  return (
    <View className="flex-1 items-center justify-center gap-1 px-6 pb-16">
      <Ionicons name={icon} size={36} color={themeColors['ink-muted']} accessible={false} />
      <Text variant="title" className="mt-3 text-center">
        {title}
      </Text>
      <Text tone="muted" className="text-center">
        {body}
      </Text>
      {children ? <View className="mt-6 gap-3">{children}</View> : null}
    </View>
  );
}
