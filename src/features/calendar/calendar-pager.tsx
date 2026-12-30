import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { CalendarView } from './calendar';
import { CalendarPage } from './calendar-page';
import { beginPages, turnTo, withNeighbours } from './pages';
import { SWIPE_DISTANCE } from './side-swipe';

/** For a page that wasn't swiped to. The strip of the days leaves and comes at the same speed. */
export const TURN = { duration: 320, easing: Easing.out(Easing.cubic) };
/** Goes on as fast as the finger was, and stops without swinging. */
const LET_GO = { stiffness: 260, damping: 32, mass: 1, overshootClamping: true };
/** In dp a second. A short swipe counts too if it is this fast. */
const FLICK = 500;
/** Making pages takes a moment, so new ones wait until nothing moves any more. */
const RESTING_MS = 450;

type CalendarPagerProps = {
  view: CalendarView;
  date: string;
  today: string;
  firstWeekday: number;
  /** Above a day, for the strip. */
  stripHeight: number;
  isStripAway: boolean;
  /** The user swiped: 1 to the next page, -1 to the one before. */
  onTurn: (direction: 1 | -1) => void;
};

/** The calendar as pages side by side, which follow the finger. */
export function CalendarPager({
  view,
  date,
  today,
  firstWeekday,
  stripHeight,
  isStripAway,
  onTurn,
}: CalendarPagerProps) {
  const { width } = useWindowDimensions();
  const [kept, setPages] = useState(() => beginPages({ view, date }, firstWeekday));
  const pages = turnTo(kept, { view, date }, firstWeekday);
  if (pages !== kept) setPages(pages);
  const { place } = pages.current;

  /** The place that is on the screen. Between two pages, it isn't a whole number. */
  const shown = useSharedValue(place);
  /** Where that is going to be. */
  const target = useSharedValue(place);
  const grabbedAt = useSharedValue(place);

  const prepare = useCallback(
    () => setPages((before) => withNeighbours(before, { today, firstWeekday })),
    [today, firstWeekday],
  );
  const lastPlace = useRef(place);
  useEffect(() => {
    const before = lastPlace.current;
    lastPlace.current = place;
    const goThere = () => {
      target.set(place);
      shown.set(withTiming(place, TURN));
    };
    // After a swipe, it is on its way already, or even further than this.
    if (before !== place && target.get() === before) goThere();
    const timer = setTimeout(() => {
      // Never stays between two pages, whatever came at the same time.
      if (target.get() !== place) goThere();
      prepare();
    }, RESTING_MS);
    return () => clearTimeout(timer);
  }, [place, prepare, shown, target]);

  const top = view === 'day' ? stripHeight : 0;
  const swipe = useMemo(
    () =>
      Gesture.Pan()
        // The strip has its own pages.
        .hitSlop({ top: -top })
        // Up and down still scrolls.
        .activeOffsetX([-16, 16])
        .failOffsetY([-14, 14])
        .maxPointers(1)
        .onStart(() => {
          // Also stops a page that is still moving.
          grabbedAt.set(shown.get());
          shown.set(shown.get());
          scheduleOnRN(prepare);
        })
        .onUpdate(({ translationX }) => {
          const next = grabbedAt.get() - translationX / width;
          shown.set(Math.max(target.get() - 1, Math.min(target.get() + 1, next)));
        })
        .onEnd(({ translationX, velocityX }, wasFinished) => {
          const isFlick = Math.abs(velocityX) >= FLICK;
          const goesBack = isFlick && translationX * velocityX < 0;
          const counts =
            wasFinished && !goesBack && (isFlick || Math.abs(translationX) >= SWIPE_DISTANCE);
          const direction = translationX < 0 ? 1 : -1;
          if (counts) {
            target.set(target.get() + direction);
            scheduleOnRN(onTurn, direction);
          }
          shown.set(withSpring(target.get(), { ...LET_GO, velocity: -velocityX / width }));
        }),
    [grabbedAt, onTurn, prepare, shown, target, top, width],
  );

  return (
    <GestureDetector gesture={swipe}>
      <View className="flex-1" collapsable={false}>
        {pages.all.map((page) => {
          const isCurrent = page === pages.current;
          return (
            <Place
              key={page.key}
              place={page.place}
              shown={shown}
              width={width}
              isCurrent={isCurrent}
              top={page.view === 'day' ? stripHeight : 0}
            >
              <CalendarPage
                view={page.view}
                date={page.date}
                today={today}
                firstWeekday={firstWeekday}
                isStripAway={isCurrent && isStripAway}
              />
            </Place>
          );
        })}
      </View>
    </GestureDetector>
  );
}

type PlaceProps = {
  place: number;
  shown: SharedValue<number>;
  width: number;
  isCurrent: boolean;
  top: number;
  children: ReactNode;
};

function Place({ place, shown, width, isCurrent, top, children }: PlaceProps) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: (place - shown.get()) * width }],
  }));
  return (
    <Animated.View
      pointerEvents={isCurrent ? 'auto' : 'none'}
      importantForAccessibility={isCurrent ? 'auto' : 'no-hide-descendants'}
      style={[StyleSheet.absoluteFill, { paddingTop: top }, style]}
    >
      {children}
    </Animated.View>
  );
}
