import { memo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { gradient, stop } from './gradients';
import { Text } from './text';

const ROW = 48;
/** Above and below the chosen number. */
const BESIDE = 2;
export const WHEEL_HEIGHT = (2 * BESIDE + 1) * ROW;

type WheelProps = {
  /** The name of the number, for screen readers. */
  label: string;
  /** Numbers from 0 up to one less than this. */
  count: number;
  /** The number at first. Afterwards the wheel is where the user left it. */
  value: number;
  onChange: (value: number) => void;
};

/** Rolls to a number. A tap on one beside it goes there. */
export function Wheel({ label, count, value, onChange }: WheelProps) {
  const colors = useThemeColors();
  const scroll = useRef<ScrollView>(null);
  const [first] = useState({ x: 0, y: value * ROW });
  const [chosen, setChosen] = useState(value);

  const choose = (index: number) => {
    const next = Math.min(count - 1, Math.max(0, index));
    if (next === chosen) return;
    setChosen(next);
    onChange(next);
  };
  const rollTo = (index: number) => {
    if (index < 0 || index >= count) return;
    scroll.current?.scrollTo({ y: index * ROW, animated: true });
  };

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: count - 1, now: chosen }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) =>
        rollTo(chosen + (nativeEvent.actionName === 'increment' ? 1 : -1))
      }
      style={{ width: 96, height: WHEEL_HEIGHT }}
    >
      <ScrollView
        ref={scroll}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        overScrollMode="never"
        snapToInterval={ROW}
        contentOffset={first}
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) => choose(Math.round(nativeEvent.contentOffset.y / ROW))}
        contentContainerStyle={{ paddingVertical: BESIDE * ROW }}
      >
        {Array.from({ length: count }, (_, index) => (
          <WheelNumber
            key={index}
            index={index}
            isChosen={index === chosen}
            onPress={() => rollTo(index)}
          />
        ))}
      </ScrollView>
      {(['top', 'bottom'] as const).map((side) => (
        <View
          key={side}
          pointerEvents="none"
          className={`absolute inset-x-0 ${side === 'top' ? 'top-0' : 'bottom-0'}`}
          style={[
            { height: BESIDE * ROW },
            gradient(
              `linear-gradient(to ${side}, ${stop(colors.canvas, 0, 0)}, ${stop(colors.canvas, 0.9, 100)})`,
            ),
          ]}
        />
      ))}
    </View>
  );
}

type WheelNumberProps = { index: number; isChosen: boolean; onPress: () => void };

/** Only the number that was chosen and the one that is now are drawn again. */
const WheelNumber = memo(
  function WheelNumber({ index, isChosen, onPress }: WheelNumberProps) {
    return (
      <View style={{ height: ROW }} className="items-center justify-center">
        <Text
          variant={isChosen ? 'heading' : 'title'}
          tone={isChosen ? 'ink' : 'muted'}
          maxFontSizeMultiplier={1.2}
          suppressHighlighting
          onPress={onPress}
          className="px-6"
        >
          {String(index).padStart(2, '0')}
        </Text>
      </View>
    );
  },
  (before, after) => before.isChosen === after.isChosen,
);
