import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { EASE_OUT, GRAPH_DURATION } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import { useI18n } from '@/i18n/use-i18n';
import { formatDay, formatWeekday } from '@/utils/format-date';
import { formatNumber } from '@/utils/format-number';

/** How long the last bar waits for the first one, in milliseconds. */
const WAVE = 350;
/** The space for the number above a bar. */
const NUMBER = 24;
/** The height of a day without anything. */
const EMPTY = 6;
const WEEK = 7;

type DayBarsProps = {
  dates: string[];
  /** One for each date. */
  values: number[];
  color: string;
  emptyColor: string;
  tone: 'muted' | 'on-next';
  height: number;
  /** Whether the bars may grow. They wait while nobody can see them. */
  isSeen?: boolean;
  /** A value with its unit, for screen readers. */
  describe: (value: number) => string;
};

/** A bar for each day. A week has every number, and a month only the highest one. */
export function DayBars({
  dates,
  values,
  color,
  emptyColor,
  tone,
  height,
  isSeen = true,
  describe,
}: DayBarsProps) {
  const { language } = useI18n();
  const isStill = useReducedMotion();
  // They grow from the ground, so they are flat the first time they are drawn.
  const [isUp, setIsUp] = useState(isStill);
  useEffect(() => {
    if (!isSeen) return;
    const frame = requestAnimationFrame(() => setIsUp(true));
    return () => cancelAnimationFrame(frame);
  }, [isSeen]);
  const isWeek = dates.length === WEEK;
  const highest = Math.max(...values);
  const last = dates.at(-1) ?? '';
  const words = dates.flatMap((date, index) => {
    const value = values[index] ?? 0;
    return value > 0 ? `${formatDay(date, last, language)}: ${describe(value)}` : [];
  });
  return (
    <View accessible accessibilityLabel={words.join(', ')}>
      <View className="flex-row items-end" style={{ gap: isWeek ? 8 : 3 }}>
        {values.map((value, index) => {
          const isNamed = value > 0 && (isWeek || index === values.indexOf(highest));
          return (
            // The full height from the start, or the bars would push what is below them.
            <View
              key={index}
              className="flex-1 items-center justify-end"
              style={{ height: height + NUMBER }}
            >
              <View className="w-12 items-center justify-end" style={{ height: NUMBER }}>
                {isNamed ? (
                  <Text
                    variant="caption"
                    tone={tone === 'muted' ? 'ink' : tone}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    {formatNumber(value)}
                  </Text>
                ) : null}
              </View>
              <Animated.View
                style={{
                  width: '100%',
                  maxWidth: 30,
                  height: value > 0 && isUp ? Math.max(EMPTY, (value / highest) * height) : EMPTY,
                  borderRadius: isWeek ? 9 : 4,
                  backgroundColor: value > 0 ? color : emptyColor,
                  transitionProperty: 'height',
                  transitionDuration: isStill ? 0 : GRAPH_DURATION - WAVE,
                  transitionDelay: isStill ? 0 : (index / values.length) * WAVE,
                  transitionTimingFunction: EASE_OUT,
                }}
              />
            </View>
          );
        })}
      </View>
      <View className="flex-row pt-1" style={{ gap: isWeek ? 8 : 0 }}>
        {isWeek
          ? dates.map((date) => (
              <View key={date} className="flex-1 items-center">
                <Text variant="caption" tone={tone} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                  {formatWeekday(date, language)}
                </Text>
              </View>
            ))
          : // The first day of every seven, below its bar.
            dates.map((date, index) =>
              index % WEEK === 0 ? (
                <View key={date} style={{ flex: Math.min(WEEK, dates.length - index) }}>
                  <Text variant="caption" tone={tone} maxFontSizeMultiplier={1.2}>
                    {Number(date.slice(-2))}
                  </Text>
                </View>
              ) : null,
            )}
      </View>
    </View>
  );
}
