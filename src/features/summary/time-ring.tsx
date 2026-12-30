import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Pressable, View, type GestureResponderEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { GRAPH_DURATION, SoftSwap, useCountUp, useHasChanged } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import { categoryColor, filledIcon } from '@/features/templates/category-badge';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';

import { arcPath, divideRing, partAt, pointOn } from './ring';

const SIZE = 272;
const RADIUS = 108;
const WIDTH = 42;
/** The chosen part is a little thicker, and the ring leaves room for it. */
const CHOSEN_WIDTH = 50;
const ICON = 21;
/** From the middle of the line to both sides, a little more than what is drawn. */
const REACH = 32;
/** The round end of a part, and half of the gap to the next one. */
const END = WIDTH / 2 / RADIUS + 0.022;
/** Enough for the icon. */
const SMALLEST = END * 2 + 0.04;
/** A line that ends exactly where it began wouldn't be drawn. */
const ALMOST_NOTHING = 0.002;

const TURN = { duration: GRAPH_DURATION, easing: Easing.bezier(0.22, 1, 0.36, 1) };
const CHOOSE = { duration: 240, easing: Easing.out(Easing.cubic) };

const AnimatedPath = Animated.createAnimatedComponent(Path);

type TimeRingProps = {
  parts: { id: string; value: number; category?: LabelledCategory }[];
  /** What the parts are of. With another one, the ring moves to its new parts. */
  period: string;
  /** Whether the ring may open. It isn't drawn before. */
  isSeen: boolean;
  chosen?: string;
  onChoose: (id: string) => void;
  /** The words in the middle. The large one has to be short. */
  label: string;
  value: number;
  format: (value: number) => string;
  detail: string;
};

/**
 * How the time was divided, with a part for each category in its own colour. It opens like a fan
 * from the top. In another period, the parts move to their new places.
 */
export function TimeRing(props: TimeRingProps) {
  const { parts, period, isSeen, chosen, onChoose, label, value, format, detail } = props;
  const themeColors = useThemeColors();
  const isLater = useHasChanged(period);
  const shown = parts.filter((part) => isSeen && part.value > 0);
  const angles = divideRing(
    shown.map((part) => part.value),
    SMALLEST,
  );
  const slices = shown.flatMap((part, index) => {
    const angle = angles[index];
    if (!angle) return [];
    return [
      {
        id: part.id,
        look: {
          ...angle,
          // Nothing is beside a part that is the whole ring.
          end: shown.length === 1 ? 0 : END,
          startAt: isLater ? (angle.from + angle.to) / 2 : 0,
          color: categoryColor(part.category?.color, themeColors),
          width: part.id === chosen && shown.length > 1 ? CHOSEN_WIDTH : WIDTH,
          opacity: chosen === undefined || part.id === chosen ? 1 : 0.28,
        },
        icon: part.category?.icon,
      },
    ];
  });

  // Not `onPress` of the paths: after they moved, `react-native-svg` doesn't find them any more.
  const chooseAt = ({ nativeEvent }: GestureResponderEvent) => {
    const place = { x: nativeEvent.locationX, y: nativeEvent.locationY };
    const index = partAt(angles, { size: SIZE, radius: RADIUS, reach: REACH }, place);
    const part = index === undefined ? undefined : shown[index];
    if (part) onChoose(part.id);
  };

  return (
    <View className="self-center" style={{ width: SIZE, height: SIZE }}>
      {/* The rows below say the same, and can be reached by a screen reader. */}
      <Pressable importantForAccessibility="no-hide-descendants" onPress={chooseAt}>
        <Svg width={SIZE} height={SIZE} pointerEvents="none">
          {isSeen && slices.length === 0 ? (
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke={themeColors.surface}
              strokeWidth={WIDTH}
            />
          ) : null}
          {slices.map(({ id, look }) => (
            <Slice key={id} {...look} />
          ))}
        </Svg>
        {slices.map(({ id, look, icon }) => (
          <SliceIcon key={id} {...look} icon={icon} />
        ))}
      </Pressable>
      <View
        pointerEvents="none"
        accessible
        accessibilityLabel={`${label}: ${format(value)}, ${detail}`}
        className="absolute inset-0 items-center justify-center"
      >
        <SoftSwap key={`label ${label}`}>
          <Text tone="muted" numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {label}
          </Text>
        </SoftSwap>
        <Amount value={value} format={format} isSeen={isSeen} />
        <SoftSwap key={`detail ${detail}`}>
          <Text tone="muted" numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {detail}
          </Text>
        </SoftSwap>
      </View>
    </View>
  );
}

/** The large number. It has its own component, because it changes with every frame. */
function Amount({ value, format, isSeen }: Pick<TimeRingProps, 'value' | 'format' | 'isSeen'>) {
  const shown = useCountUp(isSeen ? value : 0);
  // Chosen by the last number, or the size would jump on the way to it.
  const { length } = format(value);
  return (
    <Text
      // "6 h", "61 h 25 min" and "61 ชม. 25 นาที" all have to fit in the ring.
      variant={length > 12 ? 'title' : length > 6 ? 'heading' : 'display'}
      numberOfLines={1}
      maxFontSizeMultiplier={1.2}
      className="text-center"
    >
      {format(Math.round(shown))}
    </Text>
  );
}

type SliceAngles = { from: number; to: number; startAt: number };

/** The place of a part, on its way to where it belongs. */
function useAngles({ from, to, startAt }: SliceAngles) {
  const start = useSharedValue(startAt);
  const end = useSharedValue(startAt);
  useEffect(() => {
    start.set(withTiming(from, TURN));
    end.set(withTiming(to, TURN));
  }, [from, to, start, end]);
  return { start, end };
}

type SliceProps = SliceAngles & {
  end: number;
  color: string;
  width: number;
  opacity: number;
};

function Slice({ end: cap, color, width, opacity, ...angles }: SliceProps) {
  const { start, end } = useAngles(angles);
  const thickness = useSharedValue(width);
  const clearness = useSharedValue(opacity);
  useEffect(() => {
    thickness.set(withTiming(width, CHOOSE));
    clearness.set(withTiming(opacity, CHOOSE));
  }, [width, opacity, thickness, clearness]);

  const animatedProps = useAnimatedProps(() => {
    const first = start.get() + cap;
    const last = Math.max(first, end.get() - cap - ALMOST_NOTHING) + ALMOST_NOTHING / 2;
    return {
      d: arcPath(SIZE, RADIUS, first, last),
      strokeWidth: thickness.get(),
      opacity: clearness.get(),
    };
  });
  return (
    <AnimatedPath animatedProps={animatedProps} fill="none" stroke={color} strokeLinecap="round" />
  );
}

function SliceIcon({ icon, ...angles }: SliceAngles & { icon?: string | null }) {
  const themeColors = useThemeColors();
  const { start, end } = useAngles(angles);
  const style = useAnimatedStyle(() => {
    const { x, y } = pointOn(SIZE, RADIUS, (start.get() + end.get()) / 2);
    // It appears once its part has room for it.
    const room = Math.min(1, Math.max(0, (end.get() - start.get()) / SMALLEST));
    return {
      opacity: room,
      transform: [{ translateX: x - ICON / 2 }, { translateY: y - ICON / 2 }, { scale: room }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      <Ionicons name={filledIcon(icon)} size={ICON} color={themeColors['on-category']} />
    </Animated.View>
  );
}
