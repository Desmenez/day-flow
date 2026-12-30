import { Gesture } from 'react-native-gesture-handler';

/** How far a finger has to move sideways to change the date. */
export const SWIPE_DISTANCE = 60;

/** A swipe to the left goes on, and one to the right goes back. Up and down still scrolls. */
export const sideSwipe = (goBy: (direction: 1 | -1) => void) =>
  Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-24, 24])
    .failOffsetY([-16, 16])
    .onEnd(({ translationX }) => {
      if (Math.abs(translationX) >= SWIPE_DISTANCE) goBy(translationX < 0 ? 1 : -1);
    });
