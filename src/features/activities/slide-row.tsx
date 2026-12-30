import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState, type ReactNode } from 'react';
import { useWindowDimensions, Vibration, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/ui/text';
import { SWIPE_DISTANCE } from '@/features/calendar/side-swipe';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

/** How far a row has to be moved until letting go counts. */
const FAR_ENOUGH = 110;
/** It doesn't follow the finger further than this. */
const FARTHEST = 150;
/** What it moves by to a side that does nothing. */
const STUCK = 14;
/** Where a word begins to appear and is complete. Before that, the row still covers it. */
const WORD = [60, 90];
/** From the side of the screen, or of the box. */
const WORD_SPACE = 26;
/** How much of the bright colour the row takes on its way, before letting go counts. */
const TINT = 0.2;
const TURN_MS = 200;
/** In dp a second. A finger that begins faster than this swipes to another day. */
const FAST = 400;
/** The same for one that becomes faster on its way. */
const FAST_LATER = 900;
/** The speed that Android tells is too low right after a slow start, so the time counts too. */
const TIMED_FROM = 30;
const SLOW_MS = ((FAR_ENOUGH - TIMED_FROM) / FAST) * 1000;
const VIBRATION_MS = 20;

/** Only for the gesture, never while drawing. */
const clock = () => {
  'worklet';
  return Date.now();
};

/** Each returns whether it was saved. */
export type SlideActions = {
  /** Without it, the row only slides to the left. */
  onDone?: () => boolean;
  onSkip: () => boolean;
  /** A fast swipe, which doesn't move the row: 1 to the left, -1 to the right. */
  onFastSwipe?: (direction: 1 | -1) => void;
};

export type SlideState = {
  isSliding: boolean;
  /** For the look on a bright background, which fades in once letting go counts. */
  chosen?: Side;
};

type SlideRowProps = SlideActions & {
  on: 'canvas' | 'surface';
  children: (state: SlideState) => ReactNode;
};

type Side = 'done' | 'skip';

/**
 * A row that can be moved slowly to the right for Done and to the left for Skip. The word appears in
 * the space that the row leaves. Screen readers get the same as actions of the row.
 * It needs a `GestureHandlerRootView` somewhere above it, also inside a window.
 */
export function SlideRow({ onDone, onSkip, onFastSwipe, on, children }: SlideRowProps) {
  const colors = useThemeColors();
  const { width } = useWindowDimensions();
  const isStill = useReducedMotion();
  const [isSliding, setIsSliding] = useState(false);
  /** Where it is moved to. Empty until then. */
  const [side, setSide] = useState<Side>();
  const x = useSharedValue(0);
  /** From 0 to 1, the bright background. */
  const lit = useSharedValue(0);
  /** From 0 to 1, the background itself. */
  const shown = useSharedValue(0);
  /** A finger moves it right now. */
  const isActive = useSharedValue(false);
  /** The finger is too fast for it. */
  const isFast = useSharedValue(false);
  /** When it was last closer than `TIMED_FROM`. */
  const timedFrom = useSharedValue(0);
  /** 1 for Done, -1 for Skip, 0 for neither. */
  const chosen = useSharedValue(0);
  /** The same as `side`, for the gesture. */
  const heading = useSharedValue(0);
  const isLeaving = useSharedValue(false);

  const canDone = onDone !== undefined;
  const gesture = useMemo(() => {
    const vibrate = () => Vibration.vibrate(VIBRATION_MS);
    const begin = () => setIsSliding(true);
    const rest = () => {
      setIsSliding(false);
      setSide(undefined);
    };
    const act = (result: number) => {
      // The row disappears with its activity, so it only comes back if nothing was saved.
      if (result > 0 ? onDone?.() : onSkip()) return;
      isLeaving.set(false);
      heading.set(0);
      chosen.set(0);
      lit.set(0);
      shown.set(0);
      x.set(0);
      rest();
    };
    const swipe = (direction: 1 | -1) => onFastSwipe?.(direction);
    const duration = isStill ? 0 : TURN_MS;
    const goBack = () => {
      'worklet';
      isActive.set(false);
      chosen.set(0);
      lit.set(withTiming(0, { duration }));
      shown.set(withTiming(0, { duration }));
      x.set(
        withTiming(0, { duration }, (isAtRest) => {
          // A finger can already have it again.
          if (!isAtRest || isActive.get()) return;
          heading.set(0);
          scheduleOnRN(rest);
        }),
      );
    };
    return (
      Gesture.Pan()
        // Scrolling comes first: a finger that moves up or down never slides a row.
        .activeOffsetX([-16, 16])
        .failOffsetY([-12, 12])
        .maxPointers(1)
        .onStart(({ velocityX }) => {
          if (isLeaving.get()) return;
          if (Math.abs(velocityX) >= FAST) {
            isFast.set(true);
            return;
          }
          isActive.set(true);
          timedFrom.set(clock());
          shown.set(withTiming(1, { duration }));
          scheduleOnRN(begin);
        })
        .onUpdate(({ translationX, velocityX }) => {
          if (!isActive.get()) return;
          const farthest = canDone ? FARTHEST : STUCK;
          const next = Math.max(-FARTHEST, Math.min(farthest, translationX));
          const result = next >= FAR_ENOUGH ? 1 : next <= -FAR_ENOUGH ? -1 : 0;
          if (Math.abs(next) < TIMED_FROM) timedFrom.set(clock());
          // Many fast swipes begin slowly. Once the row is bright, it keeps its promise.
          const isTooFast =
            Math.abs(velocityX) >= FAST_LATER ||
            (result !== 0 && clock() - timedFrom.get() < SLOW_MS);
          if (chosen.get() === 0 && isTooFast) {
            isFast.set(true);
            goBack();
            return;
          }
          if (next !== 0 && Math.sign(next) !== heading.get()) {
            heading.set(Math.sign(next));
            scheduleOnRN(setSide, next > 0 ? 'done' : 'skip');
          }
          x.set(next);
          if (result === chosen.get()) return;
          chosen.set(result);
          lit.set(withTiming(result === 0 ? 0 : 1, { duration }));
          if (result !== 0) scheduleOnRN(vibrate);
        })
        // Also called for a tap and a scroll.
        .onFinalize(({ translationX }, wasFinished) => {
          if (isFast.get()) {
            isFast.set(false);
            if (wasFinished && Math.abs(translationX) >= SWIPE_DISTANCE) {
              scheduleOnRN(swipe, translationX < 0 ? 1 : -1);
            }
            return;
          }
          if (!isActive.get()) return;
          const result = wasFinished ? chosen.get() : 0;
          if (result === 0) {
            goBack();
            return;
          }
          isActive.set(false);
          isLeaving.set(true);
          x.set(
            withTiming(result * width, { duration }, () => {
              scheduleOnRN(act, result);
            }),
          );
        })
    );
  }, [
    canDone,
    chosen,
    heading,
    isActive,
    isFast,
    isLeaving,
    isStill,
    lit,
    onDone,
    onFastSwipe,
    onSkip,
    shown,
    timedFrom,
    width,
    x,
  ]);

  const inset = on === 'canvas' ? 8 : 16;
  const quiet = colors[on === 'canvas' ? 'surface' : 'selected'];
  const { accent, notice } = colors;

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const groundStyle = useAnimatedStyle(() => {
    const moved = x.get();
    const far = Math.min(1, Math.abs(moved) / FAR_ENOUGH);
    // Nothing happens on that side, so it doesn't promise anything either.
    const bright = moved < 0 ? notice : canDone ? accent : quiet;
    return {
      opacity: shown.get(),
      backgroundColor: interpolateColor(
        far * TINT + lit.get() * (1 - TINT),
        [0, 1],
        [quiet, bright],
      ),
    };
  });
  const wordStyle = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(x.get()), WORD, [0, 1], Extrapolation.CLAMP),
  }));
  const quietStyle = useAnimatedStyle(() => ({ opacity: 1 - lit.get() }));
  const brightStyle = useAnimatedStyle(() => ({ opacity: lit.get() }));

  const showsWord = side === 'skip' || (side === 'done' && canDone);
  return (
    <View
      style={{
        marginHorizontal: inset,
        // Android ignores round corners that were there before anything was drawn.
        borderRadius: isSliding ? 33 : 0,
        // At rest, the ring around an activity that is going on is larger than its row.
        overflow: isSliding ? 'hidden' : 'visible',
      }}
    >
      {isSliding ? <Animated.View style={[COVER, groundStyle]} /> : null}
      {side && showsWord ? (
        <Animated.View
          importantForAccessibility="no-hide-descendants"
          style={[
            { position: 'absolute', top: 0, bottom: 0 },
            side === 'done' ? { left: WORD_SPACE - inset } : { right: WORD_SPACE - inset },
            wordStyle,
          ]}
        >
          <Animated.View style={[{ flex: 1 }, quietStyle]}>
            <Word side={side} tone={side === 'done' ? 'accent' : 'notice'} />
          </Animated.View>
          <Animated.View style={[COVER, brightStyle]}>
            <Word side={side} tone="on-accent" />
          </Animated.View>
        </Animated.View>
      ) : null}
      <GestureDetector gesture={gesture}>
        <Animated.View collapsable={false} style={[{ marginHorizontal: -inset }, rowStyle]}>
          <Animated.View style={quietStyle}>{children({ isSliding })}</Animated.View>
          {side ? (
            // The same row in the colours for a bright background, so that they can fade too.
            <Animated.View
              pointerEvents="none"
              importantForAccessibility="no-hide-descendants"
              style={[COVER, brightStyle]}
            >
              {children({ isSliding: true, chosen: side })}
            </Animated.View>
          ) : null}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const COVER = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

type WordProps = { side: Side; tone: 'accent' | 'notice' | 'on-accent' };

function Word({ side, tone }: WordProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  const isDone = side === 'done';
  return (
    <View className={`flex-1 items-center gap-1.5 ${isDone ? 'flex-row' : 'flex-row-reverse'}`}>
      <Ionicons name={isDone ? 'checkmark' : 'play-skip-forward'} size={20} color={colors[tone]} />
      {/* The space beside the row is always the same. */}
      <Text variant="strong" tone={tone} numberOfLines={1} maxFontSizeMultiplier={1.15}>
        {t(isDone ? 'today.slide.done' : 'activity.skip')}
      </Text>
    </View>
  );
}
