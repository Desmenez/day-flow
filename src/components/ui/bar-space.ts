import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** The height of the tab bar and of the + button beside it. */
export const BAR_HEIGHT = 68;
/** Between the bar, the + button and the sides of the screen. */
export const BAR_GAP = 12;

/** How far the floating bar is from the bottom of the screen. */
export const useBarBottom = () => Math.max(useSafeAreaInsets().bottom, 8) + 4;

/** The room to leave below the content of a tab, so that the bar doesn't cover its end. */
export const useBarSpace = () => useBarBottom() + BAR_HEIGHT + 24;
