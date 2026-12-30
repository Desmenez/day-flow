import Ionicons from '@expo/vector-icons/Ionicons';
import { createContext, use, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useThemeColors } from '@/hooks/use-theme-colors';

/**
 * Drag and drop for the parts of a plan and the rows of a card. While something is moved, all of
 * them are shown as lines of the same height, so that a long plan fits the screen. The list
 * underneath stays as it is until the finger is lifted.
 */

const LINE_HEIGHT = 60;
/** How close to an edge the finger has to be for the lines to move by themselves. */
const EDGE = 90;
const SPEED = 9;

export type Sorting = {
  /** One for each thing, in order, no taller than a line. */
  lines: ReactNode[];
  from: number;
  onDrop: (to: number) => void;
};

type SorterControls = {
  finger: SharedValue<number>;
  begin: (sorting: Sorting) => void;
  drop: () => void;
};

const SorterContext = createContext<SorterControls | null>(null);

type Area = { top: SharedValue<number>; height: SharedValue<number> };

/** Put around everything that can be sorted. The lines cover it while something is moved. */
export function Sorter({ children }: { children: ReactNode }) {
  const finger = useSharedValue(0);
  const top = useSharedValue(0);
  const height = useSharedValue(0);
  /** Where the first line is, from the top of the area. */
  const offset = useSharedValue(0);
  const target = useSharedValue(0);
  const area = useRef<View>(null);
  const current = useRef<Sorting>(undefined);
  const [sorting, setSorting] = useState<Sorting>();

  const controls = useMemo<SorterControls>(
    () => ({
      finger,
      begin: (started) => {
        area.current?.measureInWindow((_x, y, _width, tall) => {
          top.set(y);
          height.set(tall);
        });
        target.set(started.from);
        // The line begins under the finger.
        offset.set(finger.get() - top.get() - (started.from + 0.5) * LINE_HEIGHT);
        current.current = started;
        setSorting(started);
      },
      drop: () => {
        const done = current.current;
        if (!done) return;
        current.current = undefined;
        setSorting(undefined);
        const to = target.get();
        if (to !== done.from) done.onDrop(to);
      },
    }),
    [finger, height, offset, target, top],
  );

  return (
    <SorterContext value={controls}>
      <View
        ref={area}
        collapsable={false}
        onLayout={() =>
          area.current?.measureInWindow((_x, y, _width, tall) => {
            top.set(y);
            height.set(tall);
          })
        }
        className="flex-1"
      >
        {children}
        {sorting ? (
          <Lines
            {...sorting}
            finger={finger}
            offset={offset}
            target={target}
            area={{ top, height }}
          />
        ) : null}
      </View>
    </SorterContext>
  );
}

type LinesProps = Sorting & {
  finger: SharedValue<number>;
  offset: SharedValue<number>;
  target: SharedValue<number>;
  area: Area;
};

function Lines({ lines, from, finger, offset, target, area }: LinesProps) {
  const count = lines.length;
  const { top, height } = area;

  useFrameCallback(() => {
    const y = finger.get() - top.get();
    const listEnd = offset.get() + count * LINE_HEIGHT;
    if (y < EDGE && offset.get() < 12) {
      offset.set(offset.get() + (SPEED * (EDGE - y)) / EDGE);
    } else if (y > height.get() - EDGE && listEnd > height.get() - 12) {
      offset.set(offset.get() - (SPEED * (y - height.get() + EDGE)) / EDGE);
    }
    const at = Math.floor((y - offset.get()) / LINE_HEIGHT);
    target.set(Math.min(count - 1, Math.max(0, at)));
  });

  return (
    <Animated.View
      entering={FadeIn.duration(120)}
      // Drawn over the plan, which screen readers move with buttons instead.
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' }}
    >
      <View className="absolute inset-0 bg-canvas" />
      {lines.map((line, index) => (
        <Line
          key={index}
          index={index}
          from={from}
          count={count}
          finger={finger}
          offset={offset}
          target={target}
          top={top}
        >
          {line}
        </Line>
      ))}
    </Animated.View>
  );
}

type LineProps = {
  index: number;
  from: number;
  count: number;
  finger: SharedValue<number>;
  offset: SharedValue<number>;
  target: SharedValue<number>;
  top: SharedValue<number>;
  children: ReactNode;
};

function Line({ index, from, count, finger, offset, target, top, children }: LineProps) {
  const isHeld = index === from;
  /** How many lines it makes room by. */
  const shift = useDerivedValue(() => {
    const to = target.get();
    const lines = index > from && index <= to ? -1 : index < from && index >= to ? 1 : 0;
    return withTiming(lines, { duration: 140 });
  });
  const style = useAnimatedStyle(() => {
    if (!isHeld)
      return { transform: [{ translateY: offset.get() + (index + shift.get()) * LINE_HEIGHT }] };
    const y = finger.get() - top.get() - LINE_HEIGHT / 2;
    const last = offset.get() + (count - 1) * LINE_HEIGHT;
    // It never leaves the list.
    return { transform: [{ translateY: Math.min(last + 8, Math.max(offset.get() - 8, y)) }] };
  });
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          top: 0,
          right: 0,
          left: 0,
          height: LINE_HEIGHT,
          zIndex: isHeld ? 1 : 0,
        },
        style,
      ]}
    >
      <View
        className={`mx-gutter my-1 flex-1 flex-row items-center gap-3 overflow-hidden rounded-tile border px-4 ${
          isHeld ? 'border-accent bg-selected' : 'border-line bg-surface'
        }`}
      >
        {children}
      </View>
    </Animated.View>
  );
}

type GripProps = {
  /** What it moves. It is only asked for when the finger moves. */
  sorting: () => Sorting;
  /** Tapping it shows what else can be done. Without it, it is only for a finger. */
  onPress?: () => void;
  label?: string;
};

/** The lines that are pulled to move something. Screen readers use the buttons below the plan. */
export function Grip({ sorting, onPress, label }: GripProps) {
  const controls = use(SorterContext);
  const colors = useThemeColors();
  const gesture = useMemo(() => {
    const finger = controls?.finger;
    const begin = () => controls?.begin(sorting());
    const drop = () => controls?.drop();
    return (
      Gesture.Pan()
        // Less than scrolling needs, so that the page stays still.
        .minDistance(3)
        .maxPointers(1)
        .onStart(({ absoluteY }) => {
          finger?.set(absoluteY);
          scheduleOnRN(begin);
        })
        .onUpdate(({ absoluteY }) => finger?.set(absoluteY))
        .onFinalize(() => scheduleOnRN(drop))
    );
  }, [controls, sorting]);
  return (
    <GestureDetector gesture={gesture}>
      <View
        collapsable={false}
        importantForAccessibility={onPress ? 'auto' : 'no-hide-descendants'}
        className="min-h-touch w-touch self-stretch"
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          disabled={!onPress}
          onPress={onPress}
          className="flex-1 items-center justify-center active:opacity-60"
        >
          <Ionicons name="reorder-two" size={22} color={colors['ink-muted']} accessible={false} />
        </Pressable>
      </View>
    </GestureDetector>
  );
}
