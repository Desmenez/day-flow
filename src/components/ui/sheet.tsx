import { useEffect, useRef, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardVisible } from '@/hooks/use-keyboard-visible';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { Button } from './button';
import { Text } from './text';

const OPENING = { duration: 340, easing: Easing.out(Easing.cubic) };
const CLOSING = { duration: 200, easing: Easing.in(Easing.quad) };
/** The window and its button move together when what is inside becomes higher or lower. */
const RESIZE = LinearTransition.duration(240);
const CORNER = 24;
const SCRIM = 0.6;

type SheetProps = {
  title: string;
  /** Shown instead of the title, for example with a picture. */
  heading?: ReactNode;
  /** Beside "Done", for example to delete. */
  actions?: ReactNode;
  /** The word on the button, if it isn't "Done". */
  doneLabel?: string;
  /** The button only closes it, for example a list to choose from. */
  isDoneQuiet?: boolean;
  /** Decides itself whether the window closes. */
  onDone?: () => void;
  /** Going back or tapping outside. The same as "Done" unless that is given too. */
  onClose: () => void;
  /** Stays above the button while the rest scrolls. */
  notice?: ReactNode;
  children: ReactNode;
};

/** Slides in from below with fields for one thing. What changes in it counts right away. */
export function Sheet({
  title,
  heading,
  actions,
  doneLabel,
  isDoneQuiet = false,
  onDone,
  onClose,
  notice,
  children,
}: SheetProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const isTyping = useKeyboardVisible();
  const isStill = useReducedMotion();
  const screen = useWindowDimensions().height;
  const height = useSharedValue(screen);
  /** From 0, below the screen, to 1. */
  const shown = useSharedValue(0);
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - shown.get()) * height.get() }],
  }));
  const fade = useAnimatedStyle(() => ({ opacity: shown.get() * SCRIM }));

  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  });
  useEffect(() => () => clearTimeout(closing.current), []);

  const close = () => {
    if (closing.current) return;
    if (isStill) {
      onClose();
      return;
    }
    Keyboard.dismiss();
    shown.set(withTiming(0, CLOSING));
    closing.current = setTimeout(() => latestClose.current(), CLOSING.duration);
  };

  return (
    <Modal
      transparent
      animationType="none"
      statusBarTranslucent
      // Not before: making the window takes a moment, and would eat the start of the movement.
      onShow={() => shown.set(withTiming(1, OPENING))}
      onRequestClose={close}
    >
      {/* A window is outside of the screen's own one. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Animated.View
          style={[
            { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
            { backgroundColor: colors.scrim },
            fade,
          ]}
        >
          <Pressable
            onPress={close}
            // "Done" does the same for screen readers.
            accessible={false}
            importantForAccessibility="no"
            className="flex-1"
          />
        </Animated.View>
        <Animated.View pointerEvents="box-none" style={[{ flex: 1 }, slide]}>
          <KeyboardAvoidingView
            behavior="padding"
            pointerEvents="box-none"
            className="flex-1 justify-end"
          >
            <Animated.View
              accessibilityViewIsModal
              layout={RESIZE}
              onLayout={({ nativeEvent }) => height.set(nativeEvent.layout.height)}
              style={{
                flexShrink: 1,
                marginTop: insets.top + 24,
                overflow: 'hidden',
                borderTopLeftRadius: CORNER,
                borderTopRightRadius: CORNER,
                backgroundColor: colors.canvas,
              }}
            >
              <ScrollView
                className="shrink"
                keyboardShouldPersistTaps="handled"
                contentContainerClassName="gap-4 px-gutter pb-4 pt-5"
              >
                {heading ?? (
                  <Text variant="title" accessibilityRole="header">
                    {title}
                  </Text>
                )}
                {children}
              </ScrollView>
              <Animated.View layout={RESIZE} style={{ backgroundColor: colors.canvas }}>
                {notice ? <View className="px-gutter pt-2">{notice}</View> : null}
                <View
                  className="flex-row items-center gap-2 px-gutter pt-2"
                  style={{ paddingBottom: (isTyping ? 0 : insets.bottom) + 12 }}
                >
                  {actions}
                  <View className="flex-1">
                    <Button
                      label={doneLabel ?? t('editor.done')}
                      variant={isDoneQuiet ? 'secondary' : 'primary'}
                      onPress={onDone ?? close}
                    />
                  </View>
                </View>
              </Animated.View>
            </Animated.View>
          </KeyboardAvoidingView>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}
