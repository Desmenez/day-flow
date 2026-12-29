import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBarSpace } from './bar-space';
import { FloatingButton } from './floating-button';
import { BarFade, Glow } from './gradients';
import { Text } from './text';

type ScreenProps = {
  title: string;
  /** The tab's main action, shown as a floating button. */
  action?: { label: string; onPress: () => void };
  /** A button beside the title. */
  headerButton?: ReactNode;
  children: ReactNode;
};

/** Standard layout for a tab: large title, scrolling content. */
export function Screen({ title, action, headerButton, children }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const space = useBarSpace();

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
      <Glow />
      <ScrollView
        contentContainerClassName="grow px-gutter"
        contentContainerStyle={{ paddingBottom: space }}
      >
        <View className="flex-row items-start justify-between">
          <View className="flex-1">
            <ScreenTitle title={title} />
          </View>
          {headerButton ? <View className="pt-[17px]">{headerButton}</View> : null}
        </View>
        {children}
      </ScrollView>
      <BarFade />
      {action ? <FloatingButton {...action} /> : null}
    </View>
  );
}

type ScreenTitleProps = {
  title: string;
  subtitle?: string;
  /** With less room below it, for something that belongs to the title. */
  isClose?: boolean;
};

export function ScreenTitle({ title, subtitle, isClose = false }: ScreenTitleProps) {
  return (
    <View className={isClose ? 'pb-3 pt-2' : 'pb-6 pt-4'}>
      <Text variant="display" accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text tone="muted">{subtitle}</Text> : null}
    </View>
  );
}
