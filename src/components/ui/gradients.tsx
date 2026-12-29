import { View, type ViewStyle } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { useBarSpace } from './bar-space';

/** A colour stop, for example `stop('#0A100E', 0.5, 40)`: half visible, at 40% of the way. */
export const stop = (color: string, opacity: number, percent: number) =>
  `${color}${Math.round(opacity * 255)
    .toString(16)
    .padStart(2, '0')} ${percent}%`;

/** React Native draws gradients itself, but the property still has its trial name. */
export const gradient = (value: string): ViewStyle => ({ experimental_backgroundImage: value });

/** A soft light behind the top of a screen. Put it first, so that it is behind the rest. */
export function Glow() {
  const { glow } = useThemeColors();
  return (
    <View
      pointerEvents="none"
      className="absolute -left-[120px] -right-[120px] -top-[220px] h-[620px]"
      style={gradient(
        `radial-gradient(closest-side, ${stop(glow, 0.62, 0)}, ${stop(glow, 0, 100)})`,
      )}
    />
  );
}

/** Lets a list disappear softly above something at the bottom of the screen. */
export function Fade({ height, className = '' }: { height: number; className?: string }) {
  const { canvas } = useThemeColors();
  return (
    <View
      pointerEvents="none"
      className={`absolute left-0 right-0 ${className}`}
      style={[
        { height },
        gradient(`linear-gradient(to bottom, ${stop(canvas, 0, 0)}, ${stop(canvas, 1, 72)})`),
      ]}
    />
  );
}

/** Behind the tab bar. Put it after the content of a tab, and before its + button. */
export function BarFade() {
  return <Fade height={useBarSpace() + 12} className="bottom-0" />;
}
