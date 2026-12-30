import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View, type ViewProps, type ViewStyle } from 'react-native';
import Animated, {
  cubicBezier,
  FadeIn,
  FadeInDown,
  LinearTransition,
  useReducedMotion,
  type CSSAnimationKeyframes,
} from 'react-native-reanimated';

/**
 * All movement in the app starts here. Everything stays still if the phone is set to remove
 * animations. Use `style` on `Animated.View`, because it doesn't know class names.
 */

/** Fast at first, and soft at its end. */
export const EASE_OUT = cubicBezier(0.22, 1, 0.36, 1);

/** Whether a value is no longer what it was when the component appeared. */
export function useHasChanged(value: unknown): boolean {
  const [first] = useState(value);
  const [hasChanged, setHasChanged] = useState(false);
  if (!hasChanged && value !== first) setHasChanged(true);
  return hasChanged;
}

/** Later rows wait a little longer, but nobody has to wait for the end of a long list. */
const LAST_DELAYED_ROW = 8;

/** A row of a list: rises into place, and slides when the rows above it change. */
export function Appear({ index = 0, children }: { index?: number; children: ReactNode }) {
  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(index, LAST_DELAYED_ROW) * 45).duration(320)}
      layout={LinearTransition.duration(260)}
    >
      {children}
    </Animated.View>
  );
}

/** Moves and grows softly when what is above or inside it changes. */
export function Glide({
  style,
  onLayout,
  children,
}: {
  style?: ViewStyle;
  onLayout?: ViewProps['onLayout'];
  children: ReactNode;
}) {
  return (
    <Animated.View layout={LinearTransition.duration(260)} style={style} onLayout={onLayout}>
      {children}
    </Animated.View>
  );
}

/** Appears softly. A new `key` makes it appear again, for content that replaces other content. */
export function SoftSwap({ children }: { children: ReactNode }) {
  return <Animated.View entering={FadeIn.duration(220)}>{children}</Animated.View>;
}

/** How long a graph and its number take. They have to arrive together. */
export const GRAPH_DURATION = 850;

/** How long a new page slides in. */
const PAGE_OPENING = 350;

/** Whether the page has slid in. A graph that moves before that is over before it can be seen. */
export function useHasArrived(): boolean {
  const isStill = useReducedMotion();
  const [hasArrived, setHasArrived] = useState(isStill);
  useEffect(() => {
    const timer = setTimeout(() => setHasArrived(true), PAGE_OPENING);
    return () => clearTimeout(timer);
  }, []);
  return hasArrived;
}

/** A number on its way to `value`, from zero at first and then from what it was before. */
export function useCountUp(value: number): number {
  const isStill = useReducedMotion();
  const [shown, setShown] = useState(isStill ? value : 0);
  const last = useRef(shown);
  useEffect(() => {
    const from = last.current;
    if (isStill || from === value) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function next() {
      const time = Math.min(1, (performance.now() - start) / GRAPH_DURATION);
      last.current = from + (value - from) * (1 - (1 - time) ** 4);
      setShown(last.current);
      if (time < 1) frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, isStill]);
  return isStill ? value : shown;
}

/** Becomes paler or clear again, softly. */
export function Fade({ isFaded, children }: { isFaded: boolean; children: ReactNode }) {
  const isStill = useReducedMotion();
  return (
    <Animated.View
      style={{
        opacity: isFaded ? 0.5 : 1,
        transitionProperty: 'opacity',
        transitionDuration: isStill ? 0 : 220,
      }}
    >
      {children}
    </Animated.View>
  );
}

const POP: CSSAnimationKeyframes = {
  '0%': { transform: [{ scale: 0.7 }] },
  '55%': { transform: [{ scale: 1.2 }] },
  '100%': { transform: [{ scale: 1 }] },
};

/** Gives its content a small bounce each time `isOn` becomes true. */
export function Pop({ isOn, children }: { isOn: boolean; children: ReactNode }) {
  const isStill = useReducedMotion();
  const plays = isOn && !isStill;
  return (
    <Animated.View
      style={plays ? { animationName: POP, animationDuration: 340 } : { animationName: 'none' }}
    >
      {children}
    </Animated.View>
  );
}

/** Becomes a little smaller under the finger. */
export function PressScale({ isPressed, children }: { isPressed: boolean; children: ReactNode }) {
  const isStill = useReducedMotion();
  return (
    <Animated.View
      style={{
        transform: [{ scale: isPressed && !isStill ? 0.96 : 1 }],
        transitionProperty: 'transform',
        transitionDuration: 130,
        transitionTimingFunction: EASE_OUT,
      }}
    >
      {children}
    </Animated.View>
  );
}

/** The background of the chosen option. Slides to another one. Put it before the options. */
export function SlidingPill({
  index,
  count,
  color,
  inset = 0,
  radius = 999,
}: {
  index: number;
  count: number;
  color: string;
  /** Free space on both sides, for options with a gap between them. */
  inset?: number;
  radius?: number;
}) {
  const isStill = useReducedMotion();
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: `${(index / count) * 100}%`,
        width: `${100 / count}%`,
        paddingHorizontal: inset,
        transitionProperty: 'left',
        transitionDuration: isStill ? 0 : 340,
        transitionTimingFunction: EASE_OUT,
      }}
    >
      <View style={{ flex: 1, borderRadius: radius, backgroundColor: color }} />
    </Animated.View>
  );
}

/** The filled part of a progress bar, from 0 to 1. Its track needs a height and hides the rest. */
export function ProgressFill({ share, color }: { share: number; color: string }) {
  const isStill = useReducedMotion();
  return (
    <Animated.View
      style={{
        height: '100%',
        width: `${Math.min(1, Math.max(0, share)) * 100}%`,
        borderRadius: 999,
        backgroundColor: color,
        transitionProperty: 'width',
        transitionDuration: isStill ? 0 : 420,
        transitionTimingFunction: EASE_OUT,
      }}
    />
  );
}

const pulseTo = (scale: number): CSSAnimationKeyframes => ({
  '0%': { opacity: 0.55, transform: [{ scale: 1 }] },
  '70%': { opacity: 0, transform: [{ scale }] },
  '100%': { opacity: 0, transform: [{ scale }] },
});

/**
 * A ring that keeps growing behind a round shape, for something that is going on right now.
 * It rests while another screen is open, to save the battery. Put it before the shape.
 */
export function Pulse({ color, scale = 1.45 }: { color: string; scale?: number }) {
  const isStill = useReducedMotion();
  const isFocused = useIsFocused();
  const keyframes = useMemo(() => pulseTo(scale), [scale]);
  if (isStill || !isFocused) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        borderRadius: 999,
        backgroundColor: color,
        animationName: keyframes,
        animationDuration: 2000,
        animationIterationCount: 'infinite',
        animationTimingFunction: 'ease-out',
      }}
    />
  );
}
