import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Fade } from './gradients';

type BottomBarProps = {
  children: ReactNode;
  /** Then the line that is being typed ends right above it, so nothing may cover that. */
  isAboveKeyboard?: boolean;
};

/** The main buttons of a screen, below its content. Put it after the list or the scroll view. */
export function BottomBar({ children, isAboveKeyboard = false }: BottomBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="gap-2 bg-canvas px-4 pt-1"
      style={{ paddingBottom: isAboveKeyboard ? 4 : insets.bottom + 12 }}
    >
      {/* The content disappears softly above the buttons. */}
      {isAboveKeyboard ? null : <Fade height={40} className="-top-10" />}
      {children}
    </View>
  );
}
