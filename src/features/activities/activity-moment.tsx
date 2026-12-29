import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useReducedMotion, type CSSAnimationKeyframes } from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import type { Activity } from '@/db/repositories/activity-repository';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import type { ColorName } from '@/theme/colors';

import { momentOf, type Moment } from './moment';

const LENGTH: Record<Moment, number> = { started: 1300, completed: 1900 };

const APPEAR: CSSAnimationKeyframes = {
  '0%': { opacity: 0, transform: [{ scale: 0.5 }] },
  '16%': { opacity: 1, transform: [{ scale: 1.1 }] },
  '26%': { opacity: 1, transform: [{ scale: 1 }] },
  '80%': { opacity: 1, transform: [{ scale: 1 }] },
  '100%': { opacity: 0, transform: [{ scale: 0.95 }] },
};
const RING: CSSAnimationKeyframes = {
  '0%': { opacity: 0.6, transform: [{ scale: 0.8 }] },
  '100%': { opacity: 0, transform: [{ scale: 2.4 }] },
};

const DOT_COLORS: ColorName[] = [
  'category-cooking',
  'category-study',
  'category-household',
  'category-personal',
  'category-work',
];
const DOTS = Array.from({ length: 15 }, (_, index) => {
  const angle = (index / 15) * 2 * Math.PI;
  const distance = index % 2 === 0 ? 118 : 160;
  const translate = (share: number) => [
    { translateX: Math.cos(angle) * distance * share },
    { translateY: Math.sin(angle) * distance * share },
  ];
  const keyframes: CSSAnimationKeyframes = {
    '0%': { opacity: 0, transform: [...translate(0.2), { scale: 0.4 }] },
    '20%': { opacity: 1, transform: [...translate(0.65), { scale: 1 }] },
    '60%': { opacity: 1, transform: [...translate(1), { scale: 0.9 }] },
    '100%': { opacity: 0, transform: [...translate(1.08), { scale: 0.3 }] },
  };
  return { keyframes, color: DOT_COLORS[index % DOT_COLORS.length] ?? 'accent' };
});

type ActivityMomentProps = {
  status: Activity['status'];
  /** Whether it was started just before this screen was opened. */
  isJustStarted: boolean;
};

/** Shows for a moment, over the screen, that the activity has started or is completed. */
export function ActivityMoment({ status, isJustStarted }: ActivityMomentProps) {
  const [shown, setShown] = useState<{ status: Activity['status']; moment?: Moment }>({
    status,
    moment: isJustStarted && status === 'in_progress' ? 'started' : undefined,
  });
  if (shown.status !== status) setShown({ status, moment: momentOf(shown.status, status) });
  const { moment } = shown;

  useEffect(() => {
    if (!moment) return undefined;
    const timer = setTimeout(
      () => setShown((current) => ({ ...current, moment: undefined })),
      LENGTH[moment],
    );
    return () => clearTimeout(timer);
  }, [moment]);

  return moment ? <Burst key={moment} moment={moment} /> : null;
}

function Burst({ moment }: { moment: Moment }) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const isStill = useReducedMotion();
  const isCompleted = moment === 'completed';
  return (
    <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
      {isCompleted && !isStill
        ? DOTS.map(({ keyframes, color }, index) => (
            <Animated.View
              key={index}
              style={{
                position: 'absolute',
                width: 14,
                height: 14,
                borderRadius: 7,
                // Around the round shape, which is above the words.
                marginBottom: 60,
                opacity: 0,
                backgroundColor: themeColors[color],
                animationName: keyframes,
                animationDuration: 1300,
                animationTimingFunction: 'ease-out',
              }}
            />
          ))
        : null}
      <Animated.View
        style={[
          { alignItems: 'center', gap: 12 },
          isStill
            ? undefined
            : {
                animationName: APPEAR,
                animationDuration: LENGTH[moment],
                animationFillMode: 'both',
              },
        ]}
      >
        <View className="h-28 w-28 items-center justify-center">
          {isStill ? null : (
            <Animated.View
              style={{
                position: 'absolute',
                width: 112,
                height: 112,
                borderRadius: 56,
                opacity: 0,
                backgroundColor: themeColors.accent,
                animationName: RING,
                animationDuration: 900,
                animationTimingFunction: 'ease-out',
              }}
            />
          )}
          <View className="h-28 w-28 items-center justify-center rounded-full bg-accent">
            <Ionicons
              name={isCompleted ? 'checkmark' : 'play'}
              size={isCompleted ? 60 : 48}
              color={themeColors['on-accent']}
              accessible={false}
            />
          </View>
        </View>
        <View
          // The label of a finished activity is already read out.
          accessibilityLiveRegion={isCompleted ? 'none' : 'polite'}
          className="min-w-[180px] rounded-full bg-surface px-6 py-2"
        >
          <Text variant="title" className="text-center">
            {t(isCompleted ? 'activity.moment.completed' : 'activity.moment.started')}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}
