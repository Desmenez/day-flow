import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';
import Animated, { useReducedMotion, type CSSAnimationKeyframes } from 'react-native-reanimated';

import { Pop, useHasChanged } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import type { ColorName } from '@/theme/colors';

const SPARK = 6;
const SPARK_COLORS: ColorName[] = ['accent', 'category-cooking', 'category-study'];
const SPARKS = Array.from({ length: 9 }, (_, index) => {
  const angle = (index / 9) * 2 * Math.PI;
  const distance = index % 2 === 0 ? 34 : 24;
  const at = (share: number, scale: number) => [
    { translateX: Math.cos(angle) * distance * share },
    { translateY: Math.sin(angle) * distance * share },
    { scale },
  ];
  const keyframes: CSSAnimationKeyframes = {
    '0%': { opacity: 0, transform: at(0.2, 0.4) },
    '25%': { opacity: 1, transform: at(0.6, 1) },
    '100%': { opacity: 0, transform: at(1, 0.4) },
  };
  return { keyframes, color: SPARK_COLORS[index % SPARK_COLORS.length] ?? 'accent' };
});

/** Fills when an activity becomes an event, and sparks fly from it. */
export function EventStar({ isOn, size }: { isOn: boolean; size: number }) {
  const themeColors = useThemeColors();
  const isStill = useReducedMotion();
  // Nothing moves for one that already was an event.
  const hasChanged = useHasChanged(isOn);
  return (
    <View style={{ width: size, height: size }}>
      {isOn && hasChanged && !isStill
        ? SPARKS.map(({ keyframes, color }, index) => (
            <Animated.View
              key={index}
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: (size - SPARK) / 2,
                left: (size - SPARK) / 2,
                width: SPARK,
                height: SPARK,
                borderRadius: SPARK / 2,
                opacity: 0,
                backgroundColor: themeColors[color],
                animationName: keyframes,
                animationDuration: 450,
                animationTimingFunction: 'ease-out',
              }}
            />
          ))
        : null}
      <Pop isOn={isOn && hasChanged}>
        <Ionicons
          name={isOn ? 'star' : 'star-outline'}
          size={size}
          color={themeColors.accent}
          accessible={false}
        />
      </Pop>
    </View>
  );
}

type EventChipProps = { isOn: boolean; onToggle: () => void };

/** Turns an activity into an event and back. */
export function EventChip({ isOn, onToggle }: EventChipProps) {
  const { t } = useI18n();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={t('event.title')}
      accessibilityState={{ checked: isOn }}
      hitSlop={{ top: 4, bottom: 4 }}
      onPress={onToggle}
      className={`h-10 flex-row items-center gap-2 rounded-full border px-4 ${
        isOn ? 'border-accent bg-selected' : 'border-line bg-surface'
      }`}
    >
      <EventStar isOn={isOn} size={16} />
      <Text variant="label" tone="ink">
        {t('event.title')}
      </Text>
    </Pressable>
  );
}
