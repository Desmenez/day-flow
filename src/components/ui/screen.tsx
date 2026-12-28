import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FloatingButton } from './floating-button';
import { Text } from './text';

type ScreenProps = {
  title: string;
  subtitle?: string;
  /** The tab's main action, shown as a floating button. */
  action?: { label: string; onPress: () => void };
  children: ReactNode;
};

/** Standard layout for a tab: large title, optional line below it, scrolling content. */
export function Screen({ title, subtitle, action, children }: ScreenProps) {
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
      <ScrollView contentContainerClassName={`grow px-gutter ${action ? 'pb-24' : 'pb-8'}`}>
        <ScreenTitle title={title} subtitle={subtitle} />
        {children}
      </ScrollView>
      {action ? <FloatingButton {...action} /> : null}
    </View>
  );
}

export function ScreenTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View className="pb-6 pt-4">
      <Text variant="display" accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text tone="muted">{subtitle}</Text> : null}
    </View>
  );
}
