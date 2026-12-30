import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBarSpace } from '@/components/ui/bar-space';
import { BarFade, Glow } from '@/components/ui/gradients';
import { ScreenTitle } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';

import type { DayTitle } from '@/features/calendar/day-title';
import { sideSwipe } from '@/features/calendar/side-swipe';

/** The height of the title once it is on one line. */
const SHORT_HEIGHT = 56;
/** Used until the real heights are known. */
const TITLE_HEIGHT = 116;
const STRIP_HEIGHT = 86;

type DayPageProps = {
  title: DayTitle;
  /** Stays beside the date while scrolling. */
  progress?: string;
  button: ReactNode;
  /** Stays below the title while scrolling. */
  strip: ReactNode;
  /** A new value scrolls back to the start. */
  visit: string;
  /** Room at the end for a button above the tab bar. */
  extraSpace: number;
  /** A swipe to the side: 1 for the next day, -1 for the one before. */
  onSwipe: (direction: 1 | -1) => void;
  children: ReactNode;
};

/**
 * A page for one day. Its large title becomes one line when the content scrolls, and stays at the
 * top together with the strip, so that the date is always visible.
 */
export function DayPage({
  title,
  progress,
  button,
  strip,
  visit,
  extraSpace,
  onSwipe,
  children,
}: DayPageProps) {
  const insets = useSafeAreaInsets();
  const themeColors = useThemeColors();
  const space = useBarSpace() + extraSpace;
  const [titleHeight, setTitleHeight] = useState(TITLE_HEIGHT);
  const [stripHeight, setStripHeight] = useState(STRIP_HEIGHT);
  const [contentHeight, setContentHeight] = useState(0);
  const [pageHeight, setPageHeight] = useState(0);

  const scroll = useAnimatedRef<Animated.ScrollView>();
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrolled.set(event.contentOffset.y);
  });
  const lastVisit = useRef(visit);
  useEffect(() => {
    if (lastVisit.current === visit) return;
    lastVisit.current = visit;
    scroll.current?.scrollTo({ y: 0, animated: true });
  }, [visit, scroll]);

  /** How far the header moves up until its title is on one line. */
  const distance = Math.max(1, titleHeight - SHORT_HEIGHT);
  const headerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.min(distance, Math.max(0, scrolled.get())) }],
  }));
  // These stay in their place while the header moves.
  const stillStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.min(distance, Math.max(0, scrolled.get())) }],
  }));
  const longStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrolled.get(), [0, distance * 0.6], [1, 0], Extrapolation.CLAMP),
  }));
  const shortStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrolled.get(), [distance * 0.5, distance], [0, 1], Extrapolation.CLAMP),
  }));
  const backgroundStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrolled.get(), [0, distance], [0, 1], Extrapolation.CLAMP),
  }));

  const headerHeight = insets.top + titleHeight + stripHeight;
  const height = headerHeight + contentHeight + space;
  // Content that is only a little too long still has to scroll until the title is on one line.
  const missing = height > pageHeight ? Math.max(0, pageHeight + distance - height) : 0;

  return (
    <View
      className="flex-1 bg-canvas"
      onLayout={({ nativeEvent }) => setPageHeight(nativeEvent.layout.height)}
    >
      <Glow />
      <GestureDetector gesture={sideSwipe(onSwipe)}>
        <View className="flex-1" collapsable={false}>
          <Animated.ScrollView
            ref={scroll}
            onScroll={onScroll}
            // Doesn't stop with the title halfway.
            snapToOffsets={[0, distance]}
            snapToEnd={false}
            contentContainerStyle={{ paddingTop: headerHeight, paddingBottom: space + missing }}
          >
            <View onLayout={({ nativeEvent }) => setContentHeight(nativeEvent.layout.height)}>
              {children}
            </View>
          </Animated.ScrollView>
        </View>
      </GestureDetector>
      <Animated.View
        pointerEvents="box-none"
        style={[{ position: 'absolute', top: 0, left: 0, right: 0 }, headerStyle]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              backgroundColor: themeColors.canvas,
              boxShadow: `0 6px 16px ${themeColors.scrim}40`,
            },
            backgroundStyle,
          ]}
        >
          <View className="flex-1 bg-glow/25" />
        </Animated.View>
        <View pointerEvents="box-none" style={{ paddingTop: insets.top }}>
          <View
            pointerEvents="none"
            onLayout={({ nativeEvent }) => setTitleHeight(nativeEvent.layout.height)}
          >
            <Animated.View style={longStyle}>
              <View className="pl-gutter pr-20">
                <ScreenTitle title={title.title} subtitle={title.subtitle} isClose />
              </View>
            </Animated.View>
          </View>
          <View onLayout={({ nativeEvent }) => setStripHeight(nativeEvent.layout.height)}>
            {strip}
          </View>
        </View>
        <Animated.View
          pointerEvents="none"
          // The long title says the same.
          importantForAccessibility="no-hide-descendants"
          style={[
            { position: 'absolute', top: insets.top, left: 0, right: 0, height: SHORT_HEIGHT },
            stillStyle,
          ]}
        >
          <Animated.View style={[{ flex: 1 }, shortStyle]}>
            <View className="flex-1 flex-row items-center gap-2.5 pl-gutter pr-20">
              <Text variant="title" numberOfLines={1} maxFontSizeMultiplier={1.3}>
                {title.short}
              </Text>
              <Text
                tone="muted"
                numberOfLines={1}
                maxFontSizeMultiplier={1.3}
                className="shrink grow"
              >
                {[title.shortDetail, progress].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </Animated.View>
        </Animated.View>
        <Animated.View
          style={[{ position: 'absolute', top: insets.top + 4, right: 16 }, stillStyle]}
        >
          {button}
        </Animated.View>
      </Animated.View>
      <BarFade />
    </View>
  );
}
